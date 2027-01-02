import type { LogEntry, LogKind } from '@/domain/battle/logEntry.ts';

export interface LogGroup {
    key: number;
    /** Both are missing in the lobby, and the round is missing between rounds. */
    game: number | undefined;
    round: number | undefined;
    /** Between rounds, but after at least one of them. */
    isResult: boolean;
    /** Whether the group shown before belongs to another game. */
    isNewGame: boolean;
    entries: { entry: LogEntry; /** In milliseconds. */ sinceRound: number | null }[];
}

const isStart = ({ gameType, code }: LogEntry) =>
    gameType === undefined && (code === 'roundStarted' || code === 'tiebreakerStarted');

/** Entries that follow each other in the same round. Groups without any visible entry are left out. */
export function groupEntries(entries: readonly LogEntry[], hiddenKinds: readonly LogKind[] = []): LogGroup[] {
    const groups: LogGroup[] = [];
    let startedAt: number | null = null;
    for (const entry of entries) {
        const { game, round, time } = entry;
        const last = groups.at(-1);
        let group = last;
        if (!group || group.game !== game || group.round !== round) {
            const isResult = round === undefined && last?.game === game && last?.round !== undefined;
            group = { key: groups.length, game, round, isResult, isNewGame: true, entries: [] };
            groups.push(group);
            startedAt = null;
        }
        if (isStart(entry)) startedAt = time;
        if (!hiddenKinds.includes(entry.kind)) {
            group.entries.push({ entry, sinceRound: startedAt === null ? null : time - startedAt });
        }
        if (entry.gameType === undefined && entry.code === 'roundFinished') startedAt = null;
    }
    return groups
        .filter((group) => group.entries.length > 0)
        .map((group, index, shown) => ({
            ...group,
            isNewGame: index === 0 || shown[index - 1]?.game !== group.game,
        }));
}
