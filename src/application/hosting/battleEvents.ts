import { isTiebreakerGame, tiebreakerIndex, type Battle, type BattleRules } from '@/domain/battle/battle.ts';
import type { LogEntry } from '@/domain/battle/logEntry.ts';
import type { Progress } from '@/domain/files/progressFile.ts';
import type { LoggedEvent } from '../gameModules/gameLogic.ts';

/** What is logged by the battle itself. The games have their own events. Each one is the key of a text. */
export const BATTLE_EVENTS = [
    'battleStarted',
    'battleResumed',
    'tieDecided',
    'battleFinished',
    'gameStarted',
    'tiebreakerGameStarted',
    'gameFinished',
    'roundStarted',
    'tiebreakerStarted',
    'roundFinished',
    'roundAgain',
    'roundsSkipped',
    'correctedRoundPoints',
    'correctedBattlePoints',
    'joined',
    'left',
    'removed',
    'disconnected',
    'reconnected',
] as const;
export type BattleEventCode = (typeof BATTLE_EVENTS)[number];

export interface BattleEvent extends LoggedEvent {
    code: BattleEventCode;
}

/** Where the battle is at the moment. */
export function placeOf(battle: Battle | null): Pick<LogEntry, 'game' | 'round'> {
    if (!battle) return {};
    const { phase, gameIndex: game, roundIndex: round } = battle;
    return phase === 'round' ? { game, round } : { game };
}

/** What has happened between two states of the battle. Corrections are not part of it. */
export function describeBattle(before: Battle | null, after: Battle, rules: BattleRules): BattleEvent[] {
    const events: BattleEvent[] = [];
    const finished = after.finishedGames.slice(before?.finishedGames.length ?? 0);
    const isOver = after.phase === 'battleResults' && before?.phase !== 'battleResults';

    if (before?.tie && !after.tie) {
        const winners = before.tie.scope === 'game' ? finished[0]?.winners : isOver && after.winners;
        if (winners) events.push({ kind: 'battle', code: 'tieDecided', playerIds: winners });
    }
    for (const { winners, battlePoints } of finished) {
        events.push({
            kind: 'game',
            code: 'gameFinished',
            playerIds: winners,
            values: { count: battlePoints },
        });
    }
    if (isOver) events.push({ kind: 'battle', code: 'battleFinished', playerIds: after.winners });

    if (after.phase === 'announcement' && before?.phase !== 'announcement') {
        const code = isTiebreakerGame(after, rules) ? 'tiebreakerGameStarted' : 'gameStarted';
        events.push({ kind: 'game', code });
    }
    const skippedBefore = before?.gameIndex === after.gameIndex ? before.skippedRounds.length : 0;
    const skipped = after.skippedRounds.slice(skippedBefore);
    if (skipped.length > 0) {
        events.push({ kind: 'round', code: 'roundsSkipped', values: { count: skipped.length } });
    }
    if (isNewRound(before, after)) {
        const isTiebreaker = tiebreakerIndex(after, rules) !== null;
        events.push({ kind: 'round', code: isTiebreaker ? 'tiebreakerStarted' : 'roundStarted' });
    }
    if (after.phase === 'round' && after.roundFinished && !before?.roundFinished) {
        events.push({ kind: 'round', code: 'roundFinished' });
    }
    return events;
}

export function isNewRound(before: Battle | null, after: Battle): boolean {
    return (
        after.phase === 'round' &&
        !after.roundFinished &&
        (before?.phase !== 'round' || before.roundIndex !== after.roundIndex)
    );
}

/**
 * The state to compare with when a battle is resumed. Only what follows from moving on automatically is
 * new, e.g. that a game is finished. Everything else has already been logged.
 */
export function beforeResuming(resumed: Battle, { finishedGames: known, currentGame }: Progress): Battle {
    const { phase, finishedGames } = resumed;
    return {
        ...resumed,
        phase: phase === 'battleResults' ? 'gameResults' : phase,
        skippedRounds: currentGame?.skippedRounds ?? [],
        finishedGames: finishedGames.slice(0, known.length),
    };
}
