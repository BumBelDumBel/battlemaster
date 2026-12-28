import { battlePointsFor } from '@/domain/battle/pointAllocation.ts';
import { isMoreThanExists, isUnreachable, type WinCondition } from '@/domain/battle/winCondition.ts';
import type { BattleJson } from '@/domain/files/battleFile.ts';
import { listSkinAssets } from '@/domain/files/skin.ts';
import {
    gameAssetsOf,
    regularRoundCount,
    roundLimitsOf,
    type AssetScope,
    type LoadedGame,
} from './loadBattle.ts';

export type BattleProblemCode =
    | 'battleNameMissing'
    | 'noGames'
    | 'gameNameMissing'
    | 'noRounds'
    | 'assetMissing'
    | 'skinAssetMissing'
    | 'tooFewPlayers'
    | 'tooManyPlayers'
    | 'battleUnreachable'
    | 'gameUnreachable'
    | 'battleBestOfTooHigh'
    | 'gameBestOfTooHigh';

export interface Problem {
    /** Only errors prevent a battle from being hosted. */
    severity: 'error' | 'warning';
    gameIndex: number | null;
    /** The game is only played if the battle is tied. */
    isTiebreakerGame?: true;
    roundIndex: number | null;
    /** The position among the tiebreaker rounds, if the round is one of them. */
    tiebreakerIndex?: number;
    /** Name of the field in the Creator where the problem is shown. */
    field: string;
    /** Something was not filled in yet, in contrast to a wrong value. */
    unfilled: boolean;
    message:
        | { source: 'battle'; code: BattleProblemCode; detail: string; count: number }
        | { source: 'game'; gameType: string; code: string };
}

/** What has to be known about a battle to check it, no matter if it is loaded or being edited. */
export interface CheckableBattle {
    battle: Pick<
        BattleJson,
        | 'name'
        | 'playersMin'
        | 'playersMax'
        | 'winCondition'
        | 'pointAllocation'
        | 'assets'
        | 'tiebreakerCount'
    >;
    games: readonly LoadedGame[];
    skinCss: string | null;
    hasAsset(scope: AssetScope, path: string): boolean;
}

/** Severity and field for each problem. Missing files are shown wherever the file is used. */
const KINDS: Record<
    Exclude<BattleProblemCode, 'assetMissing'>,
    { severity: Problem['severity']; field: string; unfilled?: true }
> = {
    battleNameMissing: { severity: 'error', field: 'name', unfilled: true },
    noGames: { severity: 'error', field: 'games' },
    gameNameMissing: { severity: 'error', field: 'name', unfilled: true },
    noRounds: { severity: 'error', field: 'rounds', unfilled: true },
    skinAssetMissing: { severity: 'warning', field: 'skin' },
    tooFewPlayers: { severity: 'error', field: 'playersMin' },
    tooManyPlayers: { severity: 'error', field: 'playersMax' },
    battleUnreachable: { severity: 'warning', field: 'winValue' },
    gameUnreachable: { severity: 'warning', field: 'winValue' },
    battleBestOfTooHigh: { severity: 'warning', field: 'winValue' },
    gameBestOfTooHigh: { severity: 'warning', field: 'winValue' },
};

function battleProblem(
    code: keyof typeof KINDS,
    gameIndex: number | null = null,
    { detail = '', count = 0 } = {},
): Problem {
    return {
        unfilled: false,
        ...KINDS[code],
        gameIndex,
        roundIndex: null,
        message: { source: 'battle', code, detail, count },
    };
}

/** The name of the field for a file. */
export const assetField = (path: string) => `asset:${path}`;

function assetProblem(path: string, gameIndex: number | null, roundIndex: number | null): Problem {
    return {
        severity: 'error',
        gameIndex,
        roundIndex,
        field: assetField(path),
        unfilled: false,
        message: { source: 'battle', code: 'assetMissing', detail: path, count: 0 },
    };
}

/** Values that make no sense with the existing rounds or games. */
function winConditionProblem(
    condition: WinCondition,
    available: readonly number[],
    gameIndex: number | null,
): Problem[] {
    const of = gameIndex === null ? 'battle' : 'game';
    if (isUnreachable(condition, available)) return [battleProblem(`${of}Unreachable`, gameIndex)];
    if (condition.type === 'bestOf' && isMoreThanExists(condition, available.length)) {
        const values = { detail: String(condition.value), count: available.length };
        return [battleProblem(`${of}BestOfTooHigh`, gameIndex, values)];
    }
    return [];
}

function findMissingAssets(checked: CheckableBattle, { logic, game }: LoadedGame, index: number): Problem[] {
    const missingOf = (round: unknown, roundIndex: number) =>
        logic
            .listAssets(logic.withRounds(game, [round]))
            .filter((path) => !checked.hasAsset(index, path))
            .map((path) => assetProblem(path, index, roundIndex));
    const ofGame = gameAssetsOf({ logic, game: logic.withRounds(game, []) })
        .filter((path) => !checked.hasAsset(index, path))
        .map((path) => assetProblem(path, index, null));
    const ofRounds = logic.getRounds(game).flatMap((round, roundIndex) => missingOf(round, roundIndex));
    return [...ofGame, ...ofRounds.filter(({ field }) => !ofGame.some((other) => other.field === field))];
}

/** The files of a skin are only decoration, so these are just warnings. */
function findMissingSkinAssets(
    checked: CheckableBattle,
    skinCss: string | null,
    gameIndex: number | null,
): Problem[] {
    return listSkinAssets(skinCss ?? '')
        .filter((path) => !checked.hasAsset(gameIndex ?? 'battle', path))
        .map((path) => battleProblem('skinAssetMissing', gameIndex, { detail: path }));
}

function findProblemsOfGame(checked: CheckableBattle, entry: LoadedGame, index: number): Problem[] {
    const { logic, game } = entry;
    const problems: Problem[] = [];

    if (!game.name.trim()) problems.push(battleProblem('gameNameMissing', index));
    if (regularRoundCount(entry) === 0) {
        problems.push(battleProblem('noRounds', index));
    } else {
        const available = roundLimitsOf(entry, checked.battle.playersMax)
            .slice(0, regularRoundCount(entry))
            .map(({ maxGain }) => maxGain);
        problems.push(...winConditionProblem(game.winCondition, available, index));
    }
    if (logic.playersMin !== undefined && checked.battle.playersMin < logic.playersMin) {
        problems.push(battleProblem('tooFewPlayers', index, { detail: String(logic.playersMin) }));
    }
    if (logic.playersMax !== undefined && checked.battle.playersMax > logic.playersMax) {
        problems.push(battleProblem('tooManyPlayers', index, { detail: String(logic.playersMax) }));
    }
    for (const { code, ...place } of logic.findProblems(game)) {
        const message = { source: 'game', gameType: logic.type, code } as const;
        problems.push({ severity: 'error', gameIndex: index, ...place, message });
    }
    problems.push(...findMissingSkinAssets(checked, entry.skinCss, index));
    const isTiebreakerGame = index >= checked.games.length - checked.battle.tiebreakerCount;
    return [...problems, ...findMissingAssets(checked, entry, index)].map((problem) => {
        const tiebreakerIndex = (problem.roundIndex ?? -1) - regularRoundCount(entry);
        return {
            ...problem,
            ...(isTiebreakerGame && { isTiebreakerGame }),
            ...(tiebreakerIndex >= 0 && { tiebreakerIndex }),
        };
    });
}

/** Finds everything that is unfinished or questionable in a battle. */
export function findProblems(checked: CheckableBattle): Problem[] {
    const { battle, games, skinCss } = checked;
    const problems: Problem[] = [];

    if (!battle.name.trim()) problems.push(battleProblem('battleNameMissing'));
    const regularCount = games.length - battle.tiebreakerCount;
    if (regularCount === 0) {
        problems.push(battleProblem('noGames'));
    } else {
        const available = Array.from({ length: regularCount }, (_, index) =>
            battlePointsFor(battle.pointAllocation, index),
        );
        problems.push(...winConditionProblem(battle.winCondition, available, null));
    }
    for (const path of Object.values(battle.assets)) {
        if (path && !checked.hasAsset('battle', path)) {
            problems.push(assetProblem(path, null, null));
        }
    }
    problems.push(...findMissingSkinAssets(checked, skinCss, null));
    return [...problems, ...games.flatMap((entry, index) => findProblemsOfGame(checked, entry, index))];
}
