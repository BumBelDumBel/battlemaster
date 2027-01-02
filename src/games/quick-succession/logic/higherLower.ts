import { z } from 'zod';
import { logIn, saveDraft, type Answering } from '@/domain/answers.ts';
import type { Points } from '@/domain/battle/winCondition.ts';
import type { UnitValue } from '@/domain/numbers/unitValues.ts';
import { addStrikes, strikeCountSchema, strikesSchema } from '@/domain/strikes.ts';
import { endOfTimer, runningTimerSchema } from '@/domain/timer.ts';
import { CHOICES, idsOf, type Choice, type Context, type Event, type KindLogic } from './actions.ts';
import { sumOf } from './points.ts';
import type { HigherLowerRound } from './schema.ts';
import { resolveSettings } from './settings.ts';
import { correctStrike, isDecided, pointsAtEnd, stillIn } from './standing.ts';
import { GRACE_MS } from './succession.ts';

/** "Higher Lower": everyone guesses whether the next value is higher or lower than the last one. */

const STEPS = [
    /** The value of the right item is unknown. */
    'choosing',
    'revealed',
    'finished',
] as const;

/** If both values are the same, every choice is right. */
const solutionSchema = z.enum([...CHOICES, 'equal']);
export type Solution = z.infer<typeof solutionSchema>;

const choicesSchema = z.record(z.string(), z.enum(CHOICES));

const resultSchema = z.object({
    /** The position of the right item. */
    item: z.int().min(1),
    answers: choicesSchema,
    solution: solutionSchema,
    /** Everyone who was wrong, or has not chosen anything without an excuse. */
    wrong: z.array(z.string()),
});
export type HigherLowerResult = z.infer<typeof resultSchema>;

const timerSchema = runningTimerSchema.extend({
    /** Nobody can choose anything after the end. */
    autoLogin: z.boolean(),
});

const sharedShape = {
    kind: z.literal('higherLower'),
    step: z.enum(STEPS),
    /** Of the right item. The one before is on the left. */
    position: z.int().min(1),
    strikes: strikesSchema,
    strikeLimit: strikeCountSchema,
    /** Everyone would have been out at once, so nobody got a strike. */
    isSpared: z.boolean(),
    timer: timerSchema.nullable(),
    /** The timer has ended, and everything was logged in. */
    isClosed: z.boolean(),
};

export const higherLowerViewSchema = z.object({
    ...sharedShape,
    /** Who has logged in. What they have chosen is only known with the value. */
    answered: z.array(z.string()),
    ownChoice: z.enum(CHOICES).nullable(),
    isLoggedIn: z.boolean(),
    /** Null before the value is revealed. */
    result: resultSchema.nullable(),
    /** Everything that was played, as soon as the round is finished. */
    results: z.array(resultSchema).nullable(),
    points: z.record(z.string(), z.number()).nullable(),
});
export type HigherLowerView = z.infer<typeof higherLowerViewSchema>;

export interface HigherLowerState extends z.infer<z.ZodObject<typeof sharedShape>>, Answering<Choice> {
    results: readonly HigherLowerResult[];
    pointChanges: readonly Points[];
}

/** How the value of an item compares to the one before. */
export function solutionAt({ items }: Pick<HigherLowerRound, 'items'>, position: number): Solution {
    const before: UnitValue = items[position - 1]?.value ?? 0;
    const value: UnitValue = items[position]?.value ?? 0;
    // Dates are compared like texts, as they start with the year.
    return value === before ? 'equal' : value > before ? 'higher' : 'lower';
}

/** How many items could still follow after the current one. */
export const itemsLeft = ({ position }: HigherLowerState, { items }: HigherLowerRound) =>
    items.length - 1 - position;

/** Whether the round ends instead of going on with the next item. Strikes can still change that. */
export const isOver = (
    state: HigherLowerState,
    round: HigherLowerRound,
    context: Pick<Context, 'players'>,
): boolean => isDecided(state, context) || (state.step === 'revealed' && itemsLeft(state, round) === 0);

function compare(state: HigherLowerState, round: HigherLowerRound, context: Context): HigherLowerState {
    const { start, seconds, autoLogin } = resolveSettings(context.game, round).timer;
    return {
        ...state,
        step: 'choosing',
        isSpared: false,
        timer: start === 'item' ? { since: context.now, seconds, autoLogin } : null,
        isClosed: false,
        drafts: {},
        answers: {},
    };
}

/** All mistakes count at the same time. A choice that was not logged in counts as well. */
function reveal(state: HigherLowerState, round: HigherLowerRound, context: Context): HigherLowerState {
    const { strikes, strikeLimit, position } = state;
    const answers = { ...state.drafts, ...state.answers };
    const solution = solutionAt(round, position);
    const isAway = (id: string) => context.players.some((player) => player.id === id && !player.connected);
    const wrong = stillIn(state, context).filter((id) =>
        answers[id] === undefined ? !isAway(id) : solution !== 'equal' && answers[id] !== solution,
    );
    const added = addStrikes(strikes, wrong, idsOf(context), strikeLimit);
    return {
        ...state,
        step: 'revealed',
        timer: null,
        drafts: {},
        answers,
        strikes: added,
        isSpared: wrong.length > 0 && added === strikes,
        results: [...state.results, { item: position, answers, solution, wrong }],
    };
}

function finish(state: HigherLowerState, pointChanges: readonly Points[]): HigherLowerState {
    return { ...state, step: 'finished', timer: null, pointChanges };
}

function moveOn(state: HigherLowerState, round: HigherLowerRound, context: Context): HigherLowerState {
    if (isOver(state, round, context)) {
        const isNothingLeft = itemsLeft(state, round) === 0;
        return finish(
            state,
            pointsAtEnd(state, resolveSettings(context.game, round), isNothingLeft, context),
        );
    }
    return state.step === 'revealed'
        ? compare({ ...state, position: state.position + 1 }, round, context)
        : state;
}

/** When the timer logs everything in. Slightly later than everyone sees, as choices take a while to arrive. */
const closingTime = ({ step, timer, isClosed }: HigherLowerState): number | null =>
    step === 'choosing' && timer?.autoLogin && !isClosed ? endOfTimer(timer) + GRACE_MS : null;

function closeInTime(state: HigherLowerState, { now }: Context): HigherLowerState {
    const end = closingTime(state);
    if (end === null || now < end) return state;
    return { ...state, isClosed: true, drafts: {}, answers: { ...state.drafts, ...state.answers } };
}

function reduce(
    before: HigherLowerState,
    event: Event,
    round: HigherLowerRound,
    context: Context,
): HigherLowerState {
    const state = closeInTime(before, context);
    if (event.from === 'system') return state;
    if (event.from === 'player') {
        const { playerId, action } = event;
        if (action.type !== 'choose' || action.item !== state.position || state.step !== 'choosing') {
            return state;
        }
        const isPossible =
            !state.isClosed &&
            state.answers[playerId] === undefined &&
            stillIn(state, context).includes(playerId);
        if (!isPossible) return state;
        if (action.isFinal) return logIn(state, playerId, action.value);
        return state.drafts[playerId] === action.value ? state : saveDraft(state, playerId, action.value);
    }
    return reduceHost(state, event.action, round, context);
}

function reduceHost(
    state: HigherLowerState,
    action: Extract<Event, { from: 'host' }>['action'],
    round: HigherLowerRound,
    context: Context,
): HigherLowerState {
    const { step } = state;
    switch (action.type) {
        case 'reveal':
            return step === 'choosing' ? reveal(state, round, context) : state;
        case 'next':
            return moveOn(state, round, context);
        case 'strike':
        case 'takeStrike':
            return correctStrike(state, action, context);
        case 'startTimer': {
            const { seconds, autoLogin } = action;
            return step === 'choosing'
                ? { ...state, isClosed: false, timer: { since: context.now, seconds, autoLogin } }
                : state;
        }
        case 'stopTimer':
            return state.timer ? { ...state, timer: null } : state;
        case 'endRound':
            return finish(state, []);
        default:
            return state;
    }
}

export const higherLowerLogic: KindLogic<'higherLower', HigherLowerState, HigherLowerView> = {
    start: (round, context) =>
        compare(
            {
                kind: 'higherLower',
                step: 'choosing',
                position: 1,
                strikes: {},
                strikeLimit: resolveSettings(context.game, round).strikes,
                isSpared: false,
                timer: null,
                isClosed: false,
                drafts: {},
                answers: {},
                results: [],
                pointChanges: [],
            },
            round,
            context,
        ),
    reduce,
    viewFor: (state, _round, playerId) => {
        const { kind, step, position, strikes, strikeLimit, isSpared, timer, isClosed } = state;
        const isFinished = step === 'finished';
        return {
            kind,
            step,
            position,
            strikes,
            strikeLimit,
            isSpared,
            timer,
            isClosed,
            answered: step === 'choosing' ? Object.keys(state.answers) : [],
            ownChoice: isFinished ? null : (state.answers[playerId] ?? state.drafts[playerId] ?? null),
            isLoggedIn: state.answers[playerId] !== undefined,
            result: step === 'revealed' ? (state.results.at(-1) ?? null) : null,
            results: isFinished ? [...state.results] : null,
            points: isFinished ? sumOf(state.pointChanges) : null,
        };
    },
    nextEventAt: closingTime,
    limits: (round, game) => {
        const { points } = resolveSettings(game, round);
        return { maxGain: points, maxLoss: 0, rightAnswer: points };
    },
};
