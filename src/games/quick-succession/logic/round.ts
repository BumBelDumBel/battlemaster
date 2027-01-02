import type { RoundLimits } from '@/domain/battle/battle.ts';
import { isOut, strikesOf } from '@/domain/strikes.ts';
import { roundOf, type Context, type Event, type KindLogic } from './actions.ts';
import { z } from 'zod';
import {
    higherLowerLogic,
    higherLowerViewSchema,
    type HigherLowerState,
    type HigherLowerView,
} from './higherLower.ts';
import { liarLogic, liarViewSchema, type LiarState, type LiarView } from './liar.ts';
import {
    canCorrectStrikes,
    poolStateAfter,
    rapidLogic,
    rapidViewSchema,
    type RapidState,
    type RapidView,
} from './rapid.ts';
import type { Game, Kind, Round } from './schema.ts';

/** The course of a single round, see the charts in docs/spec/quick-succession.md. */

export const playerViewSchema = z.discriminatedUnion('kind', [
    rapidViewSchema,
    liarViewSchema,
    higherLowerViewSchema,
]);
export type PlayerView = RapidView | LiarView | HigherLowerView;

/** The complete state, as the host knows it. */
export type RoundState = RapidState | LiarState | HigherLowerState;

type StateOf<K extends Kind> = Extract<RoundState, { kind: K }>;
type ViewOf<K extends Kind> = Extract<PlayerView, { kind: K }>;

const LOGIC: { [K in Kind]: KindLogic<K, StateOf<K>, ViewOf<K>> } = {
    rapid: rapidLogic,
    liar: liarLogic,
    higherLower: higherLowerLogic,
};

/** Each of them only gets rounds and states of its own kind. */
const logicFor = (kind: Kind) => LOGIC[kind] as unknown as KindLogic<Kind, RoundState, PlayerView>;

export function startRound(context: Context): RoundState {
    const round = roundOf(context);
    return logicFor(round.kind).start(round, context);
}

export function reduce(state: RoundState, event: Event, context: Context): RoundState {
    if (isFinished(state)) return state;
    return logicFor(state.kind).reduce(state, event, roundOf(context), context);
}

export const isFinished = ({ step }: Pick<RoundState, 'step'>) => step === 'finished';

export const nextEventAt = (state: RoundState) => logicFor(state.kind).nextEventAt(state);

export const viewFor = (state: RoundState, playerId: string, context: Context): PlayerView =>
    logicFor(state.kind).viewFor(state, roundOf(context), playerId);

export function roundLimits(game: Game, roundIndex: number, playerCount: number): RoundLimits {
    const round: Round = roundOf({ game, roundIndex });
    return logicFor(round.kind).limits(round, game, playerCount);
}

/** Which corrections of strikes are possible right now. */
export function strikeOptions(state: RoundState, playerId: string) {
    if (state.kind === 'liar') return { canGet: false, canLose: false };
    const isPossible = state.kind === 'rapid' ? canCorrectStrikes(state) : !isFinished(state);
    return {
        canGet: isPossible && !isOut(state.strikes, playerId, state.strikeLimit),
        canLose: isPossible && strikesOf(state.strikes, playerId) > 0,
    };
}

/** Where the next round continues in the shared list. */
export function moduleStateAfter(state: RoundState, context: Context): unknown {
    const round = roundOf(context);
    return state.kind === 'rapid' && round.kind === 'rapid'
        ? poolStateAfter(state, round)
        : context.moduleState;
}
