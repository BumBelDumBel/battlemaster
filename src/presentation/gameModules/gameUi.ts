import type { ComponentType } from 'react';
import type { ImportOutcome } from '@/application/editing/BattleEditor.ts';
import type { NamedFile } from '@/application/ports/files.ts';
import type { AnyGameLogic, GameLogic } from '@/application/gameModules/gameLogic.ts';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { BaseGame } from '@/domain/files/battleFile.ts';
import type { Strikes } from '@/domain/strikes.ts';
import type { AcceptedMedia } from '@/domain/media/mediaFormats.ts';
import type { Language, TextTree } from '../i18n/texts.ts';
import type { MenuEntry } from '../widgets/ContextMenu.tsx';
import type { IconName } from '../widgets/Icon.tsx';

/** Loads the files that belong to a game or battle. */
export interface AssetSource {
    load(path: string): Promise<Blob>;
}

/** Adds files to a game or battle in the Creator. */
export interface MediaImporter extends AssetSource {
    /** Lets the user choose files. Returns nothing if the user cancels. */
    choose(accepts: AcceptedMedia, many: boolean): Promise<NamedFile[]>;
    add(accepts: AcceptedMedia, file: NamedFile): Promise<ImportOutcome>;
}

/** What is special about a player in the current round. Shown on the tile of the player. */
export type PlayerMark = 'buzzed' | 'answered' | 'correct' | 'wrong' | 'banned' | 'turn' | 'out';
export type PlayerMarks = Readonly<Record<string, PlayerMark>>;

/** For games in which a player is out after a certain number of mistakes. Shown on every tile. */
export interface PlayerStrikes {
    limit: number;
    /** By player id. Whoever is missing has none. */
    counts: Strikes;
}

interface RoundProps<Game> {
    game: Game;
    roundIndex: number;
    players: readonly PlayerInfo[];
    assets: AssetSource;
    /** Current time of the host in milliseconds. */
    hostNow(): number;
}

export interface PlayerRoundProps<Game, PlayerView, PlayerAction> extends RoundProps<Game> {
    /** Public id of the player in front of the screen. */
    you: string;
    view: PlayerView;
    act(action: PlayerAction): void;
}

export interface HostRoundProps<Game, State, HostAction> extends RoundProps<Game> {
    state: State;
    act(action: HostAction): void;
}

/** Belongs to the tile of a single player. */
export interface PlayerBubbleProps<Game, PlayerView> extends RoundProps<Game> {
    player: PlayerInfo;
    view: PlayerView;
}

export interface HostBubbleProps<Game, State, HostAction> extends HostRoundProps<Game, State, HostAction> {
    player: PlayerInfo;
}

/** The label is a key of the texts of the game. */
export type PlayerMenuEntry = MenuEntry;

export interface GameEditorProps<Game> {
    game: Game;
    onChange(game: Game): void;
}

export interface InheritanceEditorProps<Game> extends GameEditorProps<Game> {
    /** For previews. */
    assets: AssetSource;
}

export interface PoolEditorProps<Game> {
    game: Game;
    /** Changes the current state, as adding files takes a while. */
    onChange(change: (game: Game) => Game): void;
    media: MediaImporter;
}

export interface RoundEditorProps<Game, Round> {
    game: Game;
    /** More than one if several rounds are edited together. */
    rounds: readonly Round[];
    /** The change applies to every round. */
    onChange(change: (round: Round) => Round): void;
    media: MediaImporter;
}

export interface RoundsFromMediaProps<Game, Round> {
    game: Game;
    media: MediaImporter;
    onCreate(rounds: Round[]): void;
}

/** Lets the creator of a battle recognize different kinds of rounds. */
export interface RoundLook {
    icon: IconName;
    /** As in CSS. */
    color: string;
}

/** The part of a game module that belongs to the user interface. */
export interface GameUi<Game, Round, State, PlayerAction, HostAction, PlayerView> {
    /** Needs at least `name`, `description`, `problems` with a text for each code, and `rules`. */
    texts: Record<Language, TextTree>;
    /**
     * Loads what the rounds need in addition to the .battle file, before the battle starts. Fails if this is
     * not possible, but the battle can still be played.
     */
    prepare?(game: Game): Promise<void>;
    /** Explains the game before the first round. Keys of its texts, below `rules`. */
    rules(game: Game): readonly string[];
    /** Both use `GameStage` as their outermost element. */
    PlayerRound: ComponentType<PlayerRoundProps<Game, PlayerView, PlayerAction>>;
    HostRound: ComponentType<HostRoundProps<Game, State, HostAction>>;
    marksForPlayer(view: PlayerView): PlayerMarks;
    marksForHost(state: State): PlayerMarks;
    /** Only if the game has strikes. Null if the current round has none. */
    strikesForPlayer?(view: PlayerView): PlayerStrikes | null;
    strikesForHost?(state: State): PlayerStrikes | null;
    /** What is shown above the avatar of each player during a round, e.g. an answer. */
    PlayerBubble?: ComponentType<PlayerBubbleProps<Game, PlayerView>>;
    HostBubble?: ComponentType<HostBubbleProps<Game, State, HostAction>>;
    /**
     * What the host can do with a player by right-clicking on the tile or answer. Points are added by the
     * battle. Everything should also be possible in another way.
     */
    playerMenu?(
        props: Omit<HostBubbleProps<Game, State, HostAction>, 'assets' | 'hostNow' | 'players'>,
    ): readonly PlayerMenuEntry[];
    /**
     * How many dots show the round points. Only for games that are won with a small, fixed number of
     * points. All others show a number.
     */
    pointDots?(game: Game): number | null;
    /** Only if there are settings beyond name and win condition. */
    SettingsEditor?: ComponentType<GameEditorProps<Game>>;
    DefaultsEditor: ComponentType<GameEditorProps<Game>>;
    /** Only if rounds can inherit something from their game, see `inheritance` in the game.json. */
    InheritanceEditor?: ComponentType<InheritanceEditorProps<Game>>;
    /** Only if rounds can share something, see `pool` in the game.json. */
    PoolEditor?: ComponentType<PoolEditorProps<Game>>;
    RoundEditor: ComponentType<RoundEditorProps<Game, Round>>;
    /** Shown in the title of the page, next to the number of the round. */
    RoundNameEditor?: ComponentType<Omit<RoundEditorProps<Game, Round>, 'media' | 'game'>>;
    /** Shown in the list of rounds. */
    roundLook?(round: Round): RoundLook;
    /** Shown below the defaults. */
    RoundsFromMedia?: ComponentType<RoundsFromMediaProps<Game, Round>>;
}

export type AnyGameUi = GameUi<BaseGame, unknown, unknown, unknown, unknown, unknown>;

export interface GameModule {
    logic: AnyGameLogic;
    ui: AnyGameUi;
}

/**
 * Combines both parts of a game. The types of the parts are checked against each other here. After
 * that, the rest of the app does not have to know them, as it only passes the values through.
 */
export function defineGame<Game extends BaseGame, Round, State, PlayerAction, HostAction, PlayerView>(
    logic: GameLogic<Game, Round, State, PlayerAction, HostAction, PlayerView>,
    ui: GameUi<Game, Round, State, PlayerAction, HostAction, PlayerView>,
): GameModule {
    return { logic: logic, ui: ui as unknown as AnyGameUi };
}
