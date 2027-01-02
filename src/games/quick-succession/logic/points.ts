import type { Points } from '@/domain/battle/winCondition.ts';

/** What everyone has got in a round. */
export function sumOf(changes: readonly Points[]): Points {
    const total: Record<string, number> = {};
    for (const change of changes) {
        for (const [id, value] of Object.entries(change)) total[id] = (total[id] ?? 0) + value;
    }
    return total;
}
