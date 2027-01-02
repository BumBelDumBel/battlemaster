import { z } from 'zod';
import { onlyChanges, pointsForWrong } from '@/domain/battle/buzzerPoints.ts';
import type { Points } from '@/domain/battle/winCondition.ts';
import { idsOf, type Context, type Event, type KindLogic } from './actions.ts';
import type { LiarRound } from './schema.ts';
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

/** "Who's a liar?": whoever buzzes first at an item that does not fit the statement gets points. */

const STEPS = [
    /** Only the statement is shown. */
    'ready',
    'countdown',
    'item',
    /** The time has stopped, until the host reveals whether the item is a liar. */
    'buzzed',
    'revealed',
    /** The rest of the time after a buzz. Nobody can buzz anymore. */
    'rest',
    'paused',
    /** All items were shown. */
    'over',
    'finished',
] as const;

export interface Buzz {
    item: number;
    playerId: string;
}

const resultSchema = z.object({
    item: z.int().min(0),
    isLiar: z.boolean(),
    buzzedBy: z.string().nullable(),
});
export type LiarResult = z.infer<typeof resultSchema>;

const sharedShape = {
    kind: z.literal('liar'),
    step: z.enum(STEPS),
    /** Of the current item, or of the next one if none is shown. */
    position: z.int().min(0),
    /** When the time of the step is over, or null if it has none. */
    until: z.number().nullable(),
    /** What is left of the time of the item, in milliseconds. Null if nobody has buzzed. */
    remaining: z.number().nullable(),
    /** Whether the item that someone has buzzed at is a liar. Null until the host has revealed it. */
    isLiar: z.boolean().nullable(),
    /** What the buzz at the current item has changed. */
    gained: z.record(z.string(), z.number()).nullable(),
};

/** Players see neither how many items there are, nor whether an item without a buzz was a liar. */
export const liarViewSchema = z.object({
    ...sharedShape,
    buzzedBy: z.string().nullable(),
    /** All items that were shown, as soon as the round is finished. */
    results: z.array(resultSchema).nullable(),
    points: z.record(z.string(), z.number()).nullable(),
});
export type LiarView = z.infer<typeof liarViewSchema>;

export interface LiarState {
    kind: 'liar';
    step: (typeof STEPS)[number];
    position: number;
    until: number | null;
    remaining: number | null;
    isLiar: boolean | null;
    gained: Points | null;
    willPause: boolean;
    absent: readonly string[];
    /** How many items were shown so far. */
    shownCount: number;
    /** At most one for each item. */
    buzzes: readonly Buzz[];
    pointChanges: readonly Points[];
}

export const isLiarAt = (round: LiarRound, item: number) => round.items[item]?.liar === true;

/** Who has buzzed at the current item, also if the round has moved on since then. */
export const buzzOf = ({ buzzes, position }: Pick<LiarState, 'buzzes' | 'position'>): string | null =>
    buzzes.find(({ item }) => item === position)?.playerId ?? null;

/** As long as the item is shown. */
export const currentBuzz = (state: Pick<LiarState, 'step' | 'buzzes' | 'position'>): string | null =>
    state.step === 'buzzed' || state.step === 'revealed' || state.step === 'rest' ? buzzOf(state) : null;

export function liarResults(
    { shownCount, buzzes }: Pick<LiarState, 'shownCount' | 'buzzes'>,
    round: LiarRound,
): LiarResult[] {
    return round.items.slice(0, shownCount).map((_, item) => ({
        item,
        isLiar: isLiarAt(round, item),
        buzzedBy: buzzOf({ buzzes, position: item }),
    }));
}

const NO_BUZZ = { remaining: null, isLiar: null, gained: null };

const showItem = (state: LiarState, round: LiarRound, context: Context): LiarState => ({
    ...state,
    step: 'item',
    until: context.now + resolveSettings(context.game, round).seconds * 1000,
    ...NO_BUZZ,
    shownCount: state.position + 1,
});

/** The next step follows by itself. */
function moveOn(state: LiarState, round: LiarRound, context: Context): LiarState {
    if (state.step === 'countdown') return showItem(state, round, context);
    const position = state.position + 1;
    if (position >= round.items.length) return { ...state, step: 'over', until: null, willPause: false };
    const next: LiarState = { ...state, position, ...NO_BUZZ };
    return state.willPause ? pauseNow(next) : showItem(next, round, context);
}

/** The points count immediately. */
function reveal(state: LiarState, round: LiarRound, context: Context): LiarState {
    const playerId = buzzOf(state);
    if (playerId === null) return state;
    const { points } = resolveSettings(context.game, round);
    const wasLiar = isLiarAt(round, state.position);
    const change = wasLiar
        ? onlyChanges({ [playerId]: points.correct })
        : pointsForWrong({
              points,
              playerId,
              playerIds: idsOf(context),
              roundPoints: context.roundPoints,
              negativePoints: context.game.negativePoints ?? false,
          });
    return {
        ...state,
        step: 'revealed',
        isLiar: wasLiar,
        gained: change,
        pointChanges: change ? [...state.pointChanges, change] : state.pointChanges,
    };
}

const finish = (state: LiarState): LiarState => ({
    ...state,
    ...NO_BUZZ,
    step: 'finished',
    until: null,
    willPause: false,
});

function reduce(before: LiarState, event: Event, round: LiarRound, context: Context): LiarState {
    const state = withConnections(before, context);
    const { step, until } = state;
    if (event.from === 'system') return isStepOver(state, context) ? moveOn(state, round, context) : state;
    if (event.from === 'player') {
        const { playerId, action } = event;
        const isPossible = step === 'item' && action.item === state.position;
        // The system could be late.
        if (!isPossible || until === null || isStepOver(state, context)) return state;
        return {
            ...state,
            step: 'buzzed',
            until: null,
            remaining: Math.max(0, until - context.now),
            buzzes: [...state.buzzes, { item: state.position, playerId }],
        };
    }
    switch (event.action.type) {
        case 'start':
            return step === 'ready' ? startCountdown(state, context) : state;
        case 'pause':
            return setPause(state, event.action.isOn);
        case 'reveal':
            return step === 'buzzed' ? reveal(state, round, context) : state;
        case 'continue':
            if (step === 'paused') return startCountdown(state, context);
            return step === 'revealed'
                ? { ...state, step: 'rest', until: context.now + (state.remaining ?? 0) }
                : state;
        case 'finish':
            return step === 'over' ? finish(state) : state;
        case 'endRound':
            return step === 'finished' ? state : finish(state);
    }
}

export const liarLogic: KindLogic<'liar', LiarState, LiarView> = {
    start: (_round, context) => ({
        kind: 'liar',
        ...startSuccession(context),
        ...NO_BUZZ,
        shownCount: 0,
        buzzes: [],
        pointChanges: [],
    }),
    reduce,
    viewFor: (state, round) => {
        const { willPause: _pause, absent: _absent, shownCount, buzzes, pointChanges, ...visible } = state;
        const isFinished = state.step === 'finished';
        return {
            ...visible,
            buzzedBy: currentBuzz(state),
            results: isFinished ? liarResults({ shownCount, buzzes }, round) : null,
            points: isFinished ? sumOf(pointChanges) : null,
        };
    },
    nextEventAt: endOfStep,
    limits: (round, game, playerCount) => {
        const { points } = resolveSettings(game, round);
        const liars = round.items.filter(({ liar }) => liar === true).length;
        const forWrong = (round.items.length - liars) * points.wrong;
        const canGetFromOthers = points.wrongEffect === 'others' && playerCount > 1;
        return {
            maxGain: liars * points.correct + (canGetFromOthers ? forWrong : 0),
            maxLoss: points.wrongEffect === 'lose' ? forWrong : 0,
            rightAnswer: liars > 0 ? points.correct : 0,
        };
    },
};

/** What everyone has got in this round. */
export function sumOf(changes: readonly Points[]): Points {
    const total: Record<string, number> = {};
    for (const change of changes) {
        for (const [id, value] of Object.entries(change)) total[id] = (total[id] ?? 0) + value;
    }
    return total;
}
