import { z } from 'zod';
import { onlyChanges } from '@/domain/battle/buzzerPoints.ts';
import type { Points } from '@/domain/battle/winCondition.ts';
import {
    addStrike,
    addStrikes,
    isLastStanding,
    playersLeft,
    strikeCountSchema,
    strikesSchema,
    strikeWinners,
    takeStrike,
} from '@/domain/strikes.ts';
import { idsOf, type Context, type Event, type KindLogic } from './actions.ts';
import { sumOf } from './points.ts';
import { poolPositionOf, questionsOf, type ModuleState } from './pool.ts';
import type { Game, RapidRound } from './schema.ts';
import { resolveSettings } from './settings.ts';
import {
    endOfStep,
    isStepOver,
    pauseNow,
    setPause,
    startCountdown,
    startSuccession,
    withConnections,
} from './succession.ts';

/** "Rapid fire": everyone answers true or false every time, and the last one standing wins. */

const STEPS = [
    'ready',
    'countdown',
    /** The current question can be answered. */
    'item',
    /** Everyone sees what was right, and the next question follows by itself. */
    'reveal',
    'paused',
    'finished',
] as const;

const answersSchema = z.record(z.string(), z.boolean());
export type Answers = Readonly<z.infer<typeof answersSchema>>;

const resultSchema = z.object({
    /** The position among the questions of the round. */
    question: z.int().min(0),
    answers: answersSchema,
    solution: z.boolean(),
    /** Everyone who was wrong, or has not answered without an excuse. */
    wrong: z.array(z.string()),
});
export type RapidResult = z.infer<typeof resultSchema>;

const sharedShape = {
    kind: z.literal('rapid'),
    step: z.enum(STEPS),
    /** Of the current question, or of the next one if none is shown. */
    position: z.int().min(0),
    until: z.number().nullable(),
    /** Which questions these are, see `questionsOf`. */
    poolStart: z.int().min(0),
    skipped: z.int().min(0),
    strikes: strikesSchema,
    strikeLimit: strikeCountSchema,
    /** Everyone would have been out at once, so nobody got a strike for the current question. */
    isSpared: z.boolean(),
};

export const rapidViewSchema = z.object({
    ...sharedShape,
    /** Who has answered the current question. What it was is only known to everyone with the reveal. */
    answered: z.array(z.string()),
    ownAnswer: z.boolean().nullable(),
    /** Null before the reveal. */
    result: resultSchema.nullable(),
    /** Everything that was played, as soon as the round is finished. */
    results: z.array(resultSchema).nullable(),
    points: z.record(z.string(), z.number()).nullable(),
});
export type RapidView = z.infer<typeof rapidViewSchema>;

export interface RapidState extends z.infer<z.ZodObject<typeof sharedShape>> {
    willPause: boolean;
    absent: readonly string[];
    /** Of the current question. */
    answers: Answers;
    /** Who has lost the connection during the current question, and does not get a strike for a missing answer. */
    excused: readonly string[];
    /** The position behind the last question that was shown. */
    shownCount: number;
    results: readonly RapidResult[];
    pointChanges: readonly Points[];
}

const allQuestions = (state: Pick<RapidState, 'poolStart' | 'skipped'>, round: RapidRound, game: Game) =>
    questionsOf(game, round, state);

/** Everything that was shown or skipped is used up. */
const usedCount = ({ shownCount, skipped }: Pick<RapidState, 'shownCount' | 'skipped'>) =>
    Math.max(shownCount, skipped);

/** How many questions could still follow after the current one. */
export const questionsLeft = (state: RapidState, round: RapidRound, game: Game): number =>
    allQuestions(state, round, game).length - usedCount(state);

/** Who still takes part. */
const left = ({ strikes, strikeLimit }: RapidState, context: Pick<Context, 'players'>) =>
    playersLeft(strikes, idsOf(context), strikeLimit);

const isDecided = (state: RapidState, context: Pick<Context, 'players'>) =>
    isLastStanding(state.strikes, idsOf(context), state.strikeLimit);

/** Whether the round ends instead of going on with the next question. In a pause, strikes can still change that. */
export const isAtEnd = (
    state: RapidState,
    round: RapidRound,
    context: Pick<Context, 'players' | 'game'>,
): boolean => isDecided(state, context) || questionsLeft(state, round, context.game) === 0;

function showQuestion(state: RapidState, round: RapidRound, context: Context): RapidState {
    return {
        ...state,
        step: 'item',
        until: context.now + resolveSettings(context.game, round).seconds * 1000,
        answers: {},
        excused: [],
        isSpared: false,
        shownCount: state.position + 1,
    };
}

/** All mistakes of a question count at the same time. */
function reveal(state: RapidState, round: RapidRound, context: Context): RapidState {
    const solution = allQuestions(state, round, context.game)[state.position]?.answer ?? false;
    const { answers, excused, strikes, strikeLimit, position } = state;
    const wrong = left(state, context).filter((id) =>
        answers[id] === undefined ? !excused.includes(id) : answers[id] !== solution,
    );
    const added = addStrikes(strikes, wrong, idsOf(context), strikeLimit);
    return {
        ...state,
        step: 'reveal',
        until: context.now + resolveSettings(context.game, round).revealSeconds * 1000,
        strikes: added,
        isSpared: wrong.length > 0 && added === strikes,
        results: [...state.results, { question: position, answers, solution, wrong }],
    };
}

/** As soon as the first choice of everyone counts, there is no reason to wait for the end of the time. */
function revealIfComplete(state: RapidState, round: RapidRound, context: Context): RapidState {
    if (state.step !== 'item') return state;
    if (resolveSettings(context.game, round).answering !== 'immediately') return state;
    const hasAnswered = (id: string) => state.answers[id] !== undefined;
    const waiting = left(state, context).filter((id) => !state.absent.includes(id) && !hasAnswered(id));
    return waiting.length === 0 && Object.keys(state.answers).length > 0
        ? reveal(state, round, context)
        : state;
}

function finish(state: RapidState, winners: readonly string[], round: RapidRound, game: Game): RapidState {
    const { points } = resolveSettings(game, round);
    const change = onlyChanges(Object.fromEntries(winners.map((id) => [id, points])));
    return {
        ...state,
        step: 'finished',
        until: null,
        willPause: false,
        pointChanges: change ? [change] : [],
    };
}

/** Either because one player is left, or because nothing is left. */
function finishRegularly(state: RapidState, round: RapidRound, context: Context): RapidState {
    const winners = strikeWinners({
        strikes: state.strikes,
        playerIds: idsOf(context),
        limit: state.strikeLimit,
        isNothingLeft: questionsLeft(state, round, context.game) === 0,
        nothingLeft: resolveSettings(context.game, round).nothingLeft,
    });
    return finish(state, winners, round, context.game);
}

/** The next step follows by itself. */
function moveOn(state: RapidState, round: RapidRound, context: Context): RapidState {
    if (state.step === 'countdown') return showQuestion(state, round, context);
    if (state.step === 'item') return reveal(state, round, context);
    const next = { ...state, position: state.position + 1 };
    // Also if the round is decided, as the host might want to take back a strike.
    if (state.willPause) return pauseNow(next);
    return isAtEnd(state, round, context)
        ? finishRegularly(state, round, context)
        : showQuestion(next, round, context);
}

/** Whoever loses the connection during a question is excused. */
function withPlayers(before: RapidState, context: Context): RapidState {
    const state = withConnections(before, context, (id) => left(before, context).includes(id));
    if (state.step !== 'item' || state.absent === before.absent) return state;
    const lost = state.absent.filter((id) => !before.absent.includes(id));
    return { ...state, excused: [...new Set([...state.excused, ...lost])] };
}

function reduce(before: RapidState, event: Event, round: RapidRound, context: Context): RapidState {
    const state = withPlayers(before, context);
    const { step, position } = state;
    if (event.from === 'system') {
        return isStepOver(state, context)
            ? moveOn(state, round, context)
            : revealIfComplete(state, round, context);
    }
    if (event.from === 'player') {
        const { playerId, action } = event;
        const isPossible =
            action.type === 'answer' &&
            step === 'item' &&
            action.question === position &&
            // The system could be late.
            !isStepOver(state, context) &&
            left(state, context).includes(playerId);
        if (!isPossible) return state;
        const canChange = resolveSettings(context.game, round).answering === 'untilTime';
        const known = state.answers[playerId];
        if (known === action.value || (known !== undefined && !canChange)) return state;
        const answers = { ...state.answers, [playerId]: action.value };
        return revealIfComplete({ ...state, answers }, round, context);
    }
    return reduceHost(state, event.action, round, context);
}

function reduceHost(
    state: RapidState,
    action: Extract<Event, { from: 'host' }>['action'],
    round: RapidRound,
    context: Context,
): RapidState {
    const { step, strikes, strikeLimit } = state;
    switch (action.type) {
        case 'start':
            if (step !== 'ready') return state;
            return questionsLeft(state, round, context.game) > 0 ? startCountdown(state, context) : state;
        case 'skip':
            return step === 'ready' ? skip(state, action.isBack, round, context.game) : state;
        case 'pause':
            return setPause(state, action.isOn);
        case 'continue':
            if (step !== 'paused') return state;
            return isAtEnd(state, round, context)
                ? finishRegularly(state, round, context)
                : startCountdown(state, context);
        case 'strike':
        case 'takeStrike': {
            const isPossible = canCorrectStrikes(state) && idsOf(context).includes(action.playerId);
            if (!isPossible) return state;
            const changed =
                action.type === 'strike'
                    ? addStrike(strikes, action.playerId, strikeLimit)
                    : takeStrike(strikes, action.playerId);
            return changed === strikes ? state : { ...state, strikes: changed };
        }
        case 'endRound':
            return step === 'finished' ? state : finish(state, [], round, context.game);
        default:
            return state;
    }
}

/** One question always remains. */
function skip(state: RapidState, isBack: boolean, round: RapidRound, game: Game): RapidState {
    const skipped = state.skipped + (isBack ? -1 : 1);
    const changed = { ...state, skipped, position: skipped };
    return skipped >= 0 && questionsLeft(changed, round, game) > 0 ? changed : state;
}

/** Everything else would be confusing while questions follow each other so fast. */
export const canCorrectStrikes = ({ step }: Pick<RapidState, 'step'>) => step === 'paused';

/** Where the next round continues. */
export const poolStateAfter = (state: RapidState, round: RapidRound): ModuleState => ({
    poolPosition: state.poolStart + Math.max(0, usedCount(state) - round.questions.length),
});

export const rapidLogic: KindLogic<'rapid', RapidState, RapidView> = {
    start: (round, context) => ({
        kind: 'rapid',
        ...startSuccession(context),
        poolStart: poolPositionOf(context.moduleState),
        skipped: 0,
        strikes: {},
        strikeLimit: resolveSettings(context.game, round).strikes,
        isSpared: false,
        answers: {},
        excused: [],
        shownCount: 0,
        results: [],
        pointChanges: [],
    }),
    reduce,
    viewFor: (state, _round, playerId) => {
        const { kind, step, position, until, poolStart, skipped, strikes, strikeLimit, isSpared } = state;
        const isOpen = step === 'item';
        const isFinished = step === 'finished';
        return {
            kind,
            step,
            position,
            until,
            poolStart,
            skipped,
            strikes,
            strikeLimit,
            isSpared,
            answered: isOpen ? Object.keys(state.answers) : [],
            ownAnswer: isOpen || step === 'reveal' ? (state.answers[playerId] ?? null) : null,
            result: step === 'reveal' ? (state.results.at(-1) ?? null) : null,
            results: isFinished ? [...state.results] : null,
            points: isFinished ? sumOf(state.pointChanges) : null,
        };
    },
    nextEventAt: endOfStep,
    limits: (round, game) => {
        const { points } = resolveSettings(game, round);
        return { maxGain: points, maxLoss: 0, rightAnswer: points };
    },
};
