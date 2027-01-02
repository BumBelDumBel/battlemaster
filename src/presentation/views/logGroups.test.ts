import { describe, expect, it } from 'vitest';
import type { LogEntry } from '@/domain/battle/logEntry.ts';
import { groupEntries } from './logGroups.ts';

const at = (time: number, code: string, game?: number, round?: number, kind: LogEntry['kind'] = 'round') => ({
    time,
    code,
    kind,
    ...(game !== undefined && { game }),
    ...(round !== undefined && { round }),
});

describe('groups of the log', () => {
    const entries: LogEntry[] = [
        at(0, 'joined', undefined, undefined, 'players'),
        at(1000, 'gameStarted', 0, undefined, 'game'),
        at(5000, 'roundStarted', 0, 0),
        at(7000, 'disconnected', 0, 0, 'players'),
        at(8000, 'roundFinished', 0, 0),
        at(9000, 'correctedRoundPoints', 0, 0, 'points'),
        at(10_000, 'roundStarted', 0, 1),
        at(11_000, 'gameFinished', 0, undefined, 'game'),
        at(12_000, 'gameStarted', 1, undefined, 'game'),
    ];

    it('follow the games and rounds', () => {
        const groups = groupEntries(entries);
        expect(groups.map(({ game, round }) => [game, round])).toEqual([
            [undefined, undefined],
            [0, undefined],
            [0, 0],
            [0, 1],
            [0, undefined],
            [1, undefined],
        ]);
        expect(groups.map(({ isNewGame }) => isNewGame)).toEqual([true, true, false, false, false, true]);
        expect(groups.map(({ isResult }) => isResult)).toEqual([false, false, false, false, true, false]);
    });

    it('measure the time since the start of the round until its end', () => {
        const times = groupEntries(entries).map((group) => group.entries.map(({ sinceRound }) => sinceRound));
        expect(times).toEqual([[null], [null], [0, 2000, 3000, null], [0], [null], [null]]);
    });

    it('still name the game if its start is hidden', () => {
        const groups = groupEntries(entries, ['game', 'round']);
        expect(groups.map(({ game, round, isNewGame }) => [game, round, isNewGame])).toEqual([
            [undefined, undefined, true],
            [0, 0, true],
        ]);
        expect(groups[1]?.entries[0]?.sinceRound).toBe(2000);
    });
});
