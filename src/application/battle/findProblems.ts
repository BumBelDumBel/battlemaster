import { battlePointsFor } from '@/domain/battle/pointAllocation.ts';
import { isUnreachable } from '@/domain/battle/winCondition.ts';
import type { BattleJson } from '@/domain/files/battleFile.ts';
import { listSkinAssets } from '@/domain/files/skin.ts';
import { maxRoundPointsOf, type AssetScope, type LoadedGame } from './loadBattle.ts';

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
    | 'gameUnreachable';

export interface Problem {
    /** Only errors prevent a battle from being hosted. */
    severity: 'error' | 'warning';
    gameIndex: number | null;
    roundIndex: number | null;
    message:
        | { source: 'battle'; code: BattleProblemCode; detail: string }
        | { source: 'game'; gameType: string; code: string };
}

/** What has to be known about a battle to check it, no matter if it is loaded or being edited. */
export interface CheckableBattle {
    battle: Pick<
        BattleJson,
        'name' | 'playersMin' | 'playersMax' | 'winCondition' | 'pointAllocation' | 'assets'
    >;
    games: readonly LoadedGame[];
    skinCss: string | null;
    hasAsset(scope: AssetScope, path: string): boolean;
}

function battleProblem(
    severity: Problem['severity'],
    code: BattleProblemCode,
    gameIndex: number | null = null,
    detail = '',
): Problem {
    return { severity, gameIndex, roundIndex: null, message: { source: 'battle', code, detail } };
}

function findProblemsOfGame(checked: CheckableBattle, entry: LoadedGame, index: number): Problem[] {
    const { logic, game } = entry;
    const problems: Problem[] = [];

    if (!game.name.trim()) problems.push(battleProblem('error', 'gameNameMissing', index));
    if (logic.getRounds(game).length === 0) {
        problems.push(battleProblem('error', 'noRounds', index));
    } else if (isUnreachable(game.winCondition, maxRoundPointsOf(entry))) {
        problems.push(battleProblem('warning', 'gameUnreachable', index));
    }
    if (logic.playersMin !== undefined && checked.battle.playersMin < logic.playersMin) {
        problems.push(battleProblem('error', 'tooFewPlayers', index, String(logic.playersMin)));
    }
    if (logic.playersMax !== undefined && checked.battle.playersMax > logic.playersMax) {
        problems.push(battleProblem('error', 'tooManyPlayers', index, String(logic.playersMax)));
    }
    for (const { code, roundIndex } of logic.findProblems(game)) {
        const message = { source: 'game', gameType: logic.type, code } as const;
        problems.push({ severity: 'error', gameIndex: index, roundIndex, message });
    }
    for (const path of logic.listAssets(game).filter((path) => !checked.hasAsset(index, path))) {
        problems.push(battleProblem('error', 'assetMissing', index, path));
    }
    return problems;
}

/** Finds everything that is unfinished or questionable in a battle. */
export function findProblems(checked: CheckableBattle): Problem[] {
    const { battle, games, skinCss } = checked;
    const problems: Problem[] = [];

    if (!battle.name.trim()) problems.push(battleProblem('error', 'battleNameMissing'));
    if (games.length === 0) {
        problems.push(battleProblem('error', 'noGames'));
    } else {
        const available = games.map((_, index) => battlePointsFor(battle.pointAllocation, index));
        if (isUnreachable(battle.winCondition, available)) {
            problems.push(battleProblem('warning', 'battleUnreachable'));
        }
    }
    for (const path of Object.values(battle.assets)) {
        if (path && !checked.hasAsset('battle', path)) {
            problems.push(battleProblem('error', 'assetMissing', null, path));
        }
    }
    // The files of a skin are only decoration, and cannot be added in the Creator.
    for (const path of listSkinAssets(skinCss ?? '')) {
        if (!checked.hasAsset('battle', path)) {
            problems.push(battleProblem('warning', 'skinAssetMissing', null, path));
        }
    }
    return [...problems, ...games.flatMap((entry, index) => findProblemsOfGame(checked, entry, index))];
}
