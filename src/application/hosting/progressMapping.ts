import { moveOn, nextStep, type Battle, type BattleRules } from '@/domain/battle/battle.ts';
import type { LogEntry } from '@/domain/battle/logEntry.ts';
import type { Points } from '@/domain/battle/winCondition.ts';
import { PROGRESS_FORMAT_VERSION, type Progress } from '@/domain/files/progressFile.ts';

/**
 * Conversion between a running battle and its progress file. The battle uses public player ids, the
 * file the secret ones.
 */

export interface PlayerIdentity {
    /** Public id. */
    id: string;
    secretId: string;
    name: string;
}

export interface BattleIdentity {
    battleId: string;
    battleName: string;
    fingerprint: string;
    joinCode: string;
}

/** The public ids only depend on the order of the players, so they stay the same when resuming. */
export function publicIdAt(index: number): string {
    return `p${index + 1}`;
}

function renameKeys(points: Points, names: ReadonlyMap<string, string>): Record<string, number> {
    return Object.fromEntries(
        Object.entries(points).flatMap(([id, value]) => {
            const name = names.get(id);
            return name === undefined ? [] : [[name, value]];
        }),
    );
}

function renameAll(ids: readonly string[], names: ReadonlyMap<string, string>): string[] {
    return ids.flatMap((id) => names.get(id) ?? []);
}

export function toProgress(
    battle: Battle,
    moduleState: unknown,
    players: readonly PlayerIdentity[],
    identity: BattleIdentity,
    log: readonly LogEntry[],
    now: number,
): Progress {
    const secretIds = new Map(players.map(({ id, secretId }) => [id, secretId]));
    const base = {
        formatVersion: PROGRESS_FORMAT_VERSION,
        ...identity,
        savedAt: new Date(now).toISOString(),
        players: players.map(({ id, secretId, name }) => ({
            id: secretId,
            name,
            battlePoints: battle.battlePoints[id] ?? 0,
        })),
        finishedGames: battle.finishedGames.map((game, position) => ({
            ...(game.gameIndex !== position && { index: game.gameIndex }),
            winners: renameAll(game.winners, secretIds),
            battlePoints: game.battlePoints,
            roundPoints: renameKeys(game.roundPoints, secretIds),
        })),
        log: [...log],
    } satisfies Partial<Progress>;

    if (battle.phase === 'battleResults') return { ...base, phase: 'finished' };
    if (battle.phase === 'gameResults') return { ...base, phase: 'gameResults' };
    return {
        ...base,
        phase: 'inGame',
        currentGame: {
            index: battle.gameIndex,
            roundIndex: battle.roundIndex + (battle.roundFinished ? 1 : 0),
            ...(battle.roundFinished && { moveOnPending: true }),
            // The interrupted round is played again, so its points do not count yet.
            roundPoints: renameKeys(
                battle.phase === 'round' && !battle.roundFinished
                    ? battle.pointsBeforeRound
                    : battle.roundPoints,
                secretIds,
            ),
            moduleState: moduleState ?? null,
            ...(battle.skippedRounds.length > 0 && { skippedRounds: [...battle.skippedRounds] }),
        },
    };
}

/** Continues where the battle was interrupted. The progress has to fit, see `checkProgressFits`. */
export function fromProgress(progress: Progress, rules: BattleRules): Battle {
    const { currentGame, finishedGames, players } = progress;
    const publicIds = new Map(players.map(({ id }, index) => [id, publicIdAt(index)]));
    const withAllPlayers = (points: Points): Points => ({
        ...Object.fromEntries([...publicIds.values()].map((id) => [id, 0])),
        ...renameKeys(points, publicIds),
    });

    const base = {
        battlePoints: withAllPlayers(Object.fromEntries(players.map((p) => [p.id, p.battlePoints]))),
        finishedGames: finishedGames.map((game, position) => ({
            gameIndex: game.index ?? position,
            winners: renameAll(game.winners, publicIds),
            battlePoints: game.battlePoints,
            roundPoints: withAllPlayers(game.roundPoints),
        })),
        tie: null,
        winners: [],
    };

    if (!currentGame || progress.phase !== 'inGame') {
        const roundPoints = base.finishedGames.at(-1)?.roundPoints ?? withAllPlayers({});
        return {
            ...base,
            phase: 'gameResults',
            gameIndex: base.finishedGames.at(-1)?.gameIndex ?? 0,
            roundIndex: 0,
            roundFinished: true,
            skippedRounds: [],
            roundPoints,
            pointsBeforeRound: roundPoints,
        };
    }

    const roundPoints = withAllPlayers(currentGame.roundPoints);
    const running: Battle = {
        ...base,
        phase: 'round',
        gameIndex: currentGame.index,
        roundIndex: currentGame.roundIndex - (currentGame.moveOnPending ? 1 : 0),
        roundFinished: currentGame.moveOnPending ?? false,
        skippedRounds: currentGame.skippedRounds ?? [],
        roundPoints,
        pointsBeforeRound: roundPoints,
    };
    // The host still has the choice whether to play it.
    if (nextStep(running, rules) === 'startTiebreaker') return running;
    const continued = moveOn(running, rules);
    // Coming back into a round starts with the announcement of the game, like the battle loop itself.
    return continued.phase === 'round' && !continued.roundFinished
        ? { ...continued, phase: 'announcement' }
        : continued;
}
