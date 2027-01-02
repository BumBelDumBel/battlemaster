import type { z } from 'zod';
import type { RoundLimits } from '@/domain/battle/battle.ts';
import type { LogKind, LogValues } from '@/domain/battle/logEntry.ts';
import type { Points } from '@/domain/battle/winCondition.ts';
import type { BaseGame } from '@/domain/files/battleFile.ts';

/**
 * The part of a game module that works without any user interface. The React components of a game are
 * described by `GameUi` in the presentation layer.
 *
 * Players are identified by their public id. It stays the same if a battle is resumed.
 */
export interface GameLogic<Game extends BaseGame, Round, State, PlayerAction, HostAction, PlayerView> {
    /** As written in battle.json. Also the namespace of the texts. */
    readonly type: string;
    /** Only if the game is limited by player count. */
    readonly playersMin?: number;
    readonly playersMax?: number;

    // Creating
    readonly gameSchema: z.ZodType<Game>;
    createGame(name: string): Game;
    /** Takes the defaults of the game into account. */
    createRound(game: Game): Round;
    getRounds(game: Game): readonly Round[];
    withRounds(game: Game, rounds: readonly Round[]): Game;
    /** A short text for the list of rounds. Empty if there is nothing to show yet. */
    roundLabel(round: Round): string;
    /** What is missing before the game can be played. Name, rounds and files are checked elsewhere. */
    findProblems(game: Game): GameProblem[];
    /** Key of a text of the game below `notEditable`, if the Creator does not support the round. */
    whyNotEditable?(round: Round): string | null;
    /** Paths of all files in the assets folder that are used by the game. */
    listAssets(game: Game): string[];

    // Playing
    startRound(context: RoundContext<Game>): State;
    readonly playerActionSchema: z.ZodType<PlayerAction>;
    /**
     * Returns the new state, or the very same object if the action is not possible right now.
     * Must not have side effects.
     */
    reduce(state: State, event: GameEvent<PlayerAction, HostAction>, context: RoundContext<Game>): State;
    readonly playerViewSchema: z.ZodType<PlayerView>;
    /** Leaves out everything that the player is not supposed to see yet. */
    viewFor(state: State, playerId: string, context: RoundContext<Game>): PlayerView;
    /**
     * All changes of the round points so far, in the order they have happened. New ones are only added at
     * the end, and count immediately.
     */
    pointChanges(state: State): readonly Points[];
    isFinished(state: State): boolean;
    /**
     * What the host can read in the log about a change of the round. `before` is null when the round has just
     * started. The context is the one from before the change. Start, end and corrections of points are
     * added by the battle.
     */
    describeEvents?(
        before: State | null,
        after: State,
        event: GameEvent<PlayerAction, HostAction>,
        context: RoundContext<Game>,
    ): LoggedEvent[];
    /**
     * When something happens by itself, e.g. because a timer runs out. The round then gets an event from
     * the system. Time of the host in milliseconds.
     */
    nextEventAt?(state: State): number | null;
    roundLimits(game: Game, roundIndex: number, playerCount: number): RoundLimits;
    /** For games that have to remember more between rounds than the points. Must be valid JSON. */
    moduleStateAfter?(state: State, context: RoundContext<Game>): unknown;
    /**
     * Only if it can happen that nothing is left for a round. All later rounds that cannot be played are skipped.
     *
     * @param moduleState What `moduleStateAfter` returned after the previous round. Null before the first one.
     */
    canPlayRound?(game: Game, roundIndex: number, moduleState: unknown): boolean;
}

/** An entry of the log, without everything that is the same for all entries of a moment. */
export interface LoggedEvent {
    kind: LogKind;
    /** Key of a text of the game, below `log`. It can use `names` and all values. */
    code: string;
    playerIds?: readonly string[];
    /** `change` is shown with a sign. `count` decides between singular and plural. */
    values?: LogValues;
}

export interface GameProblem {
    /** Key of a text of the game, below `problems`. */
    code: string;
    roundIndex: number | null;
    /** Name of the field in the editor where the problem is shown. */
    field: string;
    /** Something was not filled in yet, in contrast to a wrong value. */
    unfilled: boolean;
    /** An error if it is missing. */
    severity?: 'error' | 'warning';
}

export interface RoundContext<Game> {
    game: Game;
    roundIndex: number;
    players: readonly { id: string; connected: boolean }[];
    /** Time of the host in milliseconds. */
    now: number;
    /** The current round points of every player, including what this round has already changed. */
    roundPoints: Points;
    /** What `moduleStateAfter` returned after the previous round. Null in the first round. */
    moduleState: unknown;
}

export type GameEvent<PlayerAction, HostAction> =
    | { from: 'player'; playerId: string; action: PlayerAction }
    | { from: 'host'; action: HostAction }
    /** Time has passed (see `nextEventAt`), or someone has connected or disconnected. */
    | { from: 'system' };

/** Any game module, for all code that does not know which game it is dealing with. */
export type AnyGameLogic = GameLogic<BaseGame, unknown, unknown, unknown, unknown, unknown>;

export interface GameCatalog {
    find(gameType: string): AnyGameLogic | undefined;
}
