import type { LogEntry } from '@/domain/battle/logEntry.ts';

/** More than in any usual battle. Afterwards, the oldest ones are dropped. */
export const MAX_LOG_ENTRIES = 2000;

const CORRECTIONS: readonly string[] = ['correctedRoundPoints', 'correctedBattlePoints'];
const ROUND_STARTS: readonly string[] = ['roundStarted', 'tiebreakerStarted'];
const ROUND_ENDS: readonly string[] = ['roundFinished', 'roundAgain'];

const isSamePlace = (a: LogEntry, b: LogEntry) => a.game === b.game && a.round === b.round;

/** Several corrections in a row are usually one, as the host clicks several times. */
function isContinued(last: LogEntry, next: LogEntry): boolean {
    return (
        CORRECTIONS.includes(next.code) &&
        last.code === next.code &&
        isSamePlace(last, next) &&
        last.players?.[0] === next.players?.[0]
    );
}

/** Everything important that has happened in the battle. Only for the host. */
export class BattleLog {
    #entries: readonly LogEntry[];

    constructor(entries: readonly LogEntry[] = []) {
        this.#entries = entries.slice(-MAX_LOG_ENTRIES);
    }

    /** The latest one is at the end. Every change creates a new list. */
    get entries(): readonly LogEntry[] {
        return this.#entries;
    }

    add(entry: LogEntry): void {
        const last = this.#entries.at(-1);
        if (!last || !isContinued(last, entry)) {
            this.#entries = [...this.#entries, entry].slice(-MAX_LOG_ENTRIES);
            return;
        }
        const change = Number(last.values?.change) + Number(entry.values?.change);
        const others = this.#entries.slice(0, -1);
        // If it was taken back, nothing has happened.
        this.#entries =
            change === 0 ? others : [...others, { ...entry, values: { ...entry.values, change } }];
    }

    /** Whether the round was started, but never finished. */
    isInterrupted(game: number, round: number): boolean {
        const last = this.#entries.findLast(
            (entry) =>
                entry.game === game &&
                entry.round === round &&
                [...ROUND_STARTS, ...ROUND_ENDS].includes(entry.code),
        );
        return last !== undefined && ROUND_STARTS.includes(last.code);
    }
}
