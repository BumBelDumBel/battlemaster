import { z } from 'zod';
import type { TimerSeconds } from '@/domain/timer.ts';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import type { RoundLimits } from '@/domain/battle/battle.ts';
import type { Game, Kind, Round, RoundOf } from './schema.ts';

/**
 * What players do always belongs to what is shown at that moment. If it arrives after that, it is ignored instead of
 * counting for the next question or item.
 */
export const CHOICES = ['higher', 'lower'] as const;
export type Choice = (typeof CHOICES)[number];

export const playerActionSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('buzz'), item: z.int().min(0) }),
    z.object({
        type: z.literal('choose'),
        item: z.int().min(1),
        value: z.enum(CHOICES),
        /** Logged in, so it cannot be changed anymore. */
        isFinal: z.boolean(),
    }),
    z.object({ type: z.literal('answer'), question: z.int().min(0), value: z.boolean() }),
]);
export type PlayerAction = z.infer<typeof playerActionSchema>;

/** Not every kind of round has all of them. */
export type HostAction =
    | { type: 'start' }
    /** Before the start: leaves out the next question, as everyone already knows it, or brings back the last one. */
    | { type: 'skip'; isBack: boolean }
    /** Begins after the current question or item. Can be taken back until then. */
    | { type: 'pause'; isOn: boolean }
    | { type: 'continue' }
    /** Shows whether the item that someone has buzzed at is a liar. */
    | { type: 'reveal' }
    /** Corrections, e.g. after problems with a connection. */
    | { type: 'strike' | 'takeStrike'; playerId: string }
    /** The next item, or the end of the round. */
    | { type: 'next' }
    | { type: 'startTimer'; seconds: TimerSeconds; autoLogin: boolean }
    | { type: 'stopTimer' }
    /** Everything was played, so the overview follows. */
    | { type: 'finish' }
    /** Before everything was played. */
    | { type: 'endRound' };

export type Context = RoundContext<Game>;
export type Event = GameEvent<PlayerAction, HostAction>;

/** The rules of a single kind of round. They only get rounds and states of their own kind. */
export interface KindLogic<K extends Kind, State, View> {
    start(round: RoundOf<K>, context: Context): State;
    reduce(state: State, event: Event, round: RoundOf<K>, context: Context): State;
    viewFor(state: State, round: RoundOf<K>, playerId: string): View;
    nextEventAt(state: State): number | null;
    limits(round: RoundOf<K>, game: Game, playerCount: number): RoundLimits;
}

export function roundOf({ game, roundIndex }: Pick<Context, 'game' | 'roundIndex'>): Round {
    const round = game.rounds[roundIndex];
    if (!round) throw new RangeError(`There is no round ${roundIndex}`);
    return round;
}

export const idsOf = ({ players }: Pick<Context, 'players'>) => players.map(({ id }) => id);
