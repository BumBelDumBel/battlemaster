import { describe, expect, it } from 'vitest';
import type { LogEntry } from '@/domain/battle/logEntry.ts';
import { BattleLog, MAX_LOG_ENTRIES } from './BattleLog.ts';

const correction = (name: string, change: number, total: number, time = 0): LogEntry => ({
    time,
    game: 0,
    round: 1,
    kind: 'points',
    code: 'correctedRoundPoints',
    players: [name],
    values: { change, total },
});
const round = (code: string, index = 1): LogEntry => ({
    time: 0,
    game: 0,
    round: index,
    kind: 'round',
    code,
});

function logOf(...entries: LogEntry[]): BattleLog {
    const log = new BattleLog();
    for (const entry of entries) log.add(entry);
    return log;
}

describe('log of a battle', () => {
    it('turns several corrections in a row into one', () => {
        const log = logOf(correction('Anna', 1, 5), correction('Anna', 1, 6), correction('Anna', 1, 7, 9));
        expect(log.entries).toEqual([correction('Anna', 3, 7, 9)]);
        log.add(correction('Ben', 1, 1));
        log.add(correction('Anna', 1, 8));
        expect(log.entries).toHaveLength(3);
        log.add({ ...correction('Anna', 1, 9), code: 'correctedBattlePoints' });
        log.add({ ...correction('Anna', 1, 9), code: 'correctedBattlePoints', round: 2 });
        expect(log.entries).toHaveLength(5);
    });

    it('forgets corrections that were taken back', () => {
        expect(logOf(correction('Anna', 1, 5), correction('Anna', -1, 4)).entries).toEqual([]);
    });

    it('drops the oldest entries if there are too many', () => {
        const entries = Array.from({ length: MAX_LOG_ENTRIES + 5 }, (_, index) => round('x', index));
        const log = new BattleLog(entries);
        expect(log.entries).toHaveLength(MAX_LOG_ENTRIES);
        log.add(round('latest'));
        expect(log.entries).toHaveLength(MAX_LOG_ENTRIES);
        expect(log.entries[0]?.round).toBe(6);
        expect(log.entries.at(-1)?.code).toBe('latest');
    });

    it('knows whether a round was interrupted', () => {
        const log = logOf(round('roundStarted'));
        expect(log.isInterrupted(0, 1)).toBe(true);
        expect(log.isInterrupted(0, 0)).toBe(false);
        expect(log.isInterrupted(1, 1)).toBe(false);
        log.add(round('roundAgain'));
        expect(log.isInterrupted(0, 1)).toBe(false);
        log.add(round('tiebreakerStarted'));
        expect(log.isInterrupted(0, 1)).toBe(true);
        log.add(round('roundFinished'));
        expect(log.isInterrupted(0, 1)).toBe(false);
    });
});
