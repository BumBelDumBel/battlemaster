import {
    ASSETS_FOLDER,
    BATTLE_FORMAT_VERSION,
    BATTLE_JSON,
    GAME_JSON,
    gameFolder,
    SKIN_CSS,
    type BaseGame,
    type BattleJson,
} from '@/domain/files/battleFile.ts';
import { listSkinAssets } from '@/domain/files/skin.ts';
import type { CheckableBattle } from '../battle/findProblems.ts';
import { gameAssetsOf, type AssetScope, type LoadedBattle, type LoadedGame } from '../battle/loadBattle.ts';
import type { AnyGameLogic } from '../gameModules/gameLogic.ts';
import type { ArchiveEntry } from '../ports/archive.ts';

export type Assets = ReadonlyMap<string, Blob>;

/** The settings of the battle itself, without everything that is only written when saving. */
export type DraftBattle = Omit<BattleJson, 'formatVersion' | 'appVersion' | 'lastEdited' | 'games'>;

export interface DraftGame {
    /** Identifies the game while editing, as its position can change. */
    readonly key: string;
    readonly logic: AnyGameLogic;
    readonly game: BaseGame;
    readonly skinCss: string | null;
    /** Identifies each round, in the same order as the rounds of the game. */
    readonly roundKeys: readonly string[];
    readonly assets: Assets;
}

/** A battle while it is being edited. Never changed directly, every edit creates a new one. */
export interface Draft {
    readonly battle: DraftBattle;
    readonly games: readonly DraftGame[];
    readonly skinCss: string | null;
    readonly assets: Assets;
}

export function emptyDraft(id: string, name: string): Draft {
    return {
        battle: {
            id,
            name,
            description: '',
            playersMin: 2,
            playersMax: 8,
            winCondition: { type: 'playAll' },
            pointAllocation: 'constant',
            assets: {},
            tiebreakerCount: 0,
        },
        games: [],
        skinCss: null,
        assets: new Map(),
    };
}

/**
 * Loads all used files into memory. They must not be read from the .battle file later on, because the
 * browser refuses that as soon as the file has been overwritten by saving.
 */
async function copyAssets(battle: LoadedBattle, scope: AssetScope, paths: string[]): Promise<Assets> {
    const existing = [...new Set(paths)].filter((path) => battle.hasAsset(scope, path));
    const copies = await Promise.all(
        existing.map(async (path) => {
            const blob = await battle.loadAsset(scope, path);
            return [path, new Blob([await blob.arrayBuffer()], { type: blob.type })] as const;
        }),
    );
    return new Map(copies);
}

export async function draftFrom(loaded: LoadedBattle, createKey: () => string): Promise<Draft> {
    const { formatVersion: _v, appVersion: _a, lastEdited: _l, games: _g, ...battle } = loaded.battle;
    return {
        battle,
        games: await Promise.all(
            loaded.games.map(async ({ logic, game, skinCss }, index) => ({
                key: createKey(),
                logic,
                game,
                skinCss,
                roundKeys: logic.getRounds(game).map(createKey),
                assets: await copyAssets(loaded, index, usedGameAssets({ logic, game, skinCss })),
            })),
        ),
        skinCss: loaded.skinCss,
        assets: await copyAssets(loaded, 'battle', usedBattleAssets(battle, loaded.skinCss)),
    };
}

function usedBattleAssets(battle: DraftBattle, skinCss: string | null): string[] {
    return [...Object.values(battle.assets), ...listSkinAssets(skinCss ?? '')];
}

function usedGameAssets(entry: LoadedGame): string[] {
    return [...gameAssetsOf(entry), ...listSkinAssets(entry.skinCss ?? '')];
}

export function checkable(draft: Draft): CheckableBattle {
    return {
        battle: draft.battle,
        games: draft.games,
        skinCss: draft.skinCss,
        hasAsset: (scope, path) =>
            (scope === 'battle' ? draft.assets : draft.games[scope]?.assets)?.has(path) ?? false,
    };
}

function assetEntries(folder: string, assets: Assets, used: string[]): ArchiveEntry[] {
    return [...new Set(used)].flatMap((path) => {
        const content = assets.get(path);
        return content ? [{ path: `${folder}${ASSETS_FOLDER}${path}`, content }] : [];
    });
}

/** All files of the .battle file. Assets that are not used anymore are left out. */
export function filesOf(draft: Draft, appVersion: string, now: Date): ArchiveEntry[] {
    const battleJson: BattleJson = {
        formatVersion: BATTLE_FORMAT_VERSION,
        appVersion,
        ...draft.battle,
        lastEdited: now.toISOString(),
        games: draft.games.map(({ logic }) => ({ gameType: logic.type })),
    };
    const toJson = (data: unknown) => JSON.stringify(data, null, 4);
    return [
        { path: BATTLE_JSON, content: toJson(battleJson) },
        ...(draft.skinCss === null ? [] : [{ path: SKIN_CSS, content: draft.skinCss }]),
        ...assetEntries('', draft.assets, usedBattleAssets(draft.battle, draft.skinCss)),
        ...draft.games.flatMap((entry, index) => [
            { path: `${gameFolder(index)}${GAME_JSON}`, content: toJson(entry.game) },
            ...(entry.skinCss === null
                ? []
                : [{ path: `${gameFolder(index)}${SKIN_CSS}`, content: entry.skinCss }]),
            ...assetEntries(gameFolder(index), entry.assets, usedGameAssets(entry)),
        ]),
    ];
}
