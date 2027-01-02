import type { Points } from '@/domain/battle/winCondition.ts';
import type { CountPoints } from './settings.ts';

/** Points for answers that consist of several parts, where each of them is right or wrong. */

export interface Count {
    right: number;
    wrong: number;
}
/** Of every player who has answered. */
export type Counts = Readonly<Record<string, Count>>;

interface Share {
    /** How often the player gets the points for a correct answer, or the points of their rank. */
    share: number;
    isWinner: boolean;
}

/** @param size How many parts a complete answer has. */
function sharesOf(
    strategy: CountPoints['strategy'],
    counts: Counts,
    size: number,
    playerCount: number,
): [string, Share][] {
    const all = Object.values(counts);
    const most = Math.max(0, ...all.map(({ right }) => right));
    const shareOf = ({ right, wrong }: Count): number => {
        // Applies to every strategy.
        if (right === 0) return 0;
        switch (strategy) {
            case 'all':
                return right === size ? 1 : 0;
            case 'most':
                return right === most ? 1 : 0;
            case 'each':
                return right;
            case 'ranked':
                return playerCount - 1 - all.filter((other) => other.right > right).length;
            case 'risky':
                return wrong > 0 ? 0 : right;
            case 'full':
                return Math.max(0, right - wrong);
        }
    };
    return Object.entries(counts).map(([id, count]) => {
        const share = shareOf(count);
        // By rank, almost everyone gets something.
        const isWinner = strategy === 'ranked' ? count.right > 0 && count.right === most : share > 0;
        return [id, { share, isWinner }];
    });
}

/** Without anyone who gets nothing. */
export function pointsForCounts(
    { strategy, correct }: CountPoints,
    counts: Counts,
    size: number,
    playerCount: number,
): Points {
    const factor = strategy === 'ranked' ? 1 : correct;
    return Object.fromEntries(
        sharesOf(strategy, counts, size, playerCount).flatMap(([id, { share }]) =>
            share * factor > 0 ? [[id, share * factor]] : [],
        ),
    );
}

/** Who is right, as far as this can be said. Also if the points are set to 0. */
export function winnersOf({ strategy }: CountPoints, counts: Counts, size: number): string[] {
    return sharesOf(strategy, counts, size, 0).flatMap(([id, { isWinner }]) => (isWinner ? [id] : []));
}

/** The most points that a single player can get. */
export function maxPointsForCounts(
    { strategy, correct }: CountPoints,
    size: number,
    playerCount: number,
): number {
    if (strategy === 'ranked') return playerCount - 1;
    if (strategy === 'all' || strategy === 'most') return correct;
    return correct === 0 ? 0 : correct * size;
}
