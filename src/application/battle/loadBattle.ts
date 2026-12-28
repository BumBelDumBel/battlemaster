import {
    ASSETS_FOLDER,
    BATTLE_JSON,
    GAME_JSON,
    gameFolder,
    readBattleJson,
    readGameJson,
    SKIN_CSS,
    type BaseGame,
    type BattleJson,
} from '@/domain/files/battleFile.ts';
import { FileFormatError } from '@/domain/files/fileFormat.ts';
import type { BattleRules, RoundLimits } from '@/domain/battle/battle.ts';
import { mimeTypeOf } from '@/domain/media/mediaFormats.ts';
import type { AnyGameLogic, GameCatalog } from '../gameModules/gameLogic.ts';
import type { Archive, ArchiveFormat } from '../ports/archive.ts';

/** Where an asset belongs to: the battle itself, or the game with the given index. */
export type AssetScope = 'battle' | number;

export interface LoadedGame {
    logic: AnyGameLogic;
    game: BaseGame;
    /** Applied on top of the skin of the battle while the game is played. */
    skinCss: string | null;
}

/** A .battle file that has been read and whose structure is correct. It may still be unfinished. */
export interface LoadedBattle {
    readonly fingerprint: string;
    readonly battle: BattleJson;
    readonly games: readonly LoadedGame[];
    readonly skinCss: string | null;
    hasAsset(scope: AssetScope, path: string): boolean;
    loadAsset(scope: AssetScope, path: string): Promise<Blob>;
}

function assetPath(scope: AssetScope, path: string): string {
    return `${scope === 'battle' ? '' : gameFolder(scope)}${ASSETS_FOLDER}${path}`;
}

async function readRequired(archive: Archive, path: string): Promise<string> {
    if (!archive.has(path)) throw new FileFormatError('missingFile', path);
    return archive.readText(path);
}

/** Fails with a FileFormatError that says what is wrong with the file. */
export async function loadBattle(
    file: Blob,
    fileName: string,
    format: ArchiveFormat,
    catalog: GameCatalog,
): Promise<LoadedBattle> {
    const archive = await format.open(file, fileName);
    if (!archive.has(BATTLE_JSON)) throw new FileFormatError('notABattle', fileName);
    const { battle, formatVersion } = readBattleJson(await archive.readText(BATTLE_JSON));

    const games = await Promise.all(
        battle.games.map(async ({ gameType }, index): Promise<LoadedGame> => {
            const logic = catalog.find(gameType);
            if (!logic) throw new FileFormatError('unknownGameType', BATTLE_JSON, gameType);
            const path = `${gameFolder(index)}${GAME_JSON}`;
            const text = await readRequired(archive, path);
            const game = readGameJson(text, path, formatVersion, logic.gameSchema);
            if (game.tiebreakerCount > logic.getRounds(game).length) {
                throw new FileFormatError('invalidField', path, 'tiebreakerCount');
            }
            const skinPath = `${gameFolder(index)}${SKIN_CSS}`;
            const skinCss = archive.has(skinPath) ? await archive.readText(skinPath) : null;
            return { logic, game, skinCss };
        }),
    );

    return {
        fingerprint: archive.fingerprint,
        battle,
        games,
        skinCss: archive.has(SKIN_CSS) ? await archive.readText(SKIN_CSS) : null,
        hasAsset: (scope, path) => archive.has(assetPath(scope, path)),
        loadAsset: (scope, path) => archive.readBlob(assetPath(scope, path), mimeTypeOf(path)),
    };
}

/** All files of a game, except for those of its skin. */
export function gameAssetsOf({ logic, game }: Pick<LoadedGame, 'logic' | 'game'>): string[] {
    const background = game.assets?.background;
    return [...(background === undefined ? [] : [background]), ...logic.listAssets(game)];
}

/** How many rounds a game has without the tiebreaker rounds, which come after them. */
export function regularRoundCount({ logic, game }: Pick<LoadedGame, 'logic' | 'game'>): number {
    return logic.getRounds(game).length - game.tiebreakerCount;
}

/** Regular rounds first, then the tiebreaker rounds. */
export function roundLimitsOf({ logic, game }: LoadedGame, playerCount: number): RoundLimits[] {
    return logic.getRounds(game).map((_, index) => logic.roundLimits(game, index, playerCount));
}

export function rulesOf(
    { battle, games }: Pick<LoadedBattle, 'battle' | 'games'>,
    playerCount: number,
): BattleRules {
    return {
        winCondition: battle.winCondition,
        pointAllocation: battle.pointAllocation,
        tiebreakerCount: battle.tiebreakerCount,
        games: games.map((entry) => {
            const limits = roundLimitsOf(entry, playerCount);
            const regularCount = regularRoundCount(entry);
            return {
                winCondition: entry.game.winCondition,
                rounds: limits.slice(0, regularCount),
                tiebreakers: limits.slice(regularCount),
                negativePoints: entry.game.negativePoints ?? false,
            };
        }),
    };
}
