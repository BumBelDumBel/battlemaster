import type { RoundLimits } from '@/domain/battle/battle.ts';
import { roundOf, type Context, type Event, type KindLogic } from './actions.ts';
import { liarLogic, liarViewSchema, type LiarState, type LiarView } from './liar.ts';
import type { Game, Kind, Round } from './schema.ts';

/** The course of a single round, see the charts in docs/spec/quick-succession.md. */

export const playerViewSchema = liarViewSchema;
export type PlayerView = LiarView;

/** The complete state, as the host knows it. */
export type RoundState = LiarState;

type StateOf<K extends Kind> = Extract<RoundState, { kind: K }>;
type ViewOf<K extends Kind> = Extract<PlayerView, { kind: K }>;

const LOGIC: { [K in Kind]: KindLogic<K, StateOf<K>, ViewOf<K>> } = { liar: liarLogic };

/** Each of them only gets rounds and states of its own kind. */
const logicFor = (kind: Kind) => LOGIC[kind];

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
