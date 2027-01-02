import { describe, expect, it } from 'vitest';
import { maxPointsForCounts, pointsForCounts, winnersOf, type Counts } from './counting.ts';
import type { CountPoints } from './settings.ts';

const COUNTS: Counts = {
    a: { right: 4, wrong: 1 },
    b: { right: 4, wrong: 0 },
    c: { right: 1, wrong: 3 },
    d: { right: 0, wrong: 2 },
};
const points = (strategy: CountPoints['strategy'], correct = 2, counts = COUNTS) =>
    pointsForCounts({ strategy, correct }, counts, 4, 4);

describe('points for answers with several parts', () => {
    it('depend on the strategy', () => {
        expect(points('all')).toEqual({ a: 2, b: 2 });
        expect(points('most')).toEqual({ a: 2, b: 2 });
        expect(points('each')).toEqual({ a: 8, b: 8, c: 2 });
        expect(points('risky')).toEqual({ b: 8 });
        expect(points('full')).toEqual({ a: 6, b: 8 });
    });

    it('are given by rank, but not without any right answer', () => {
        expect(points('ranked')).toEqual({ a: 3, b: 3, c: 1 });
    });

    it('are never given to someone with nothing right', () => {
        const nothing = { a: { right: 0, wrong: 1 }, b: { right: 0, wrong: 0 } };
        for (const strategy of ['all', 'most', 'each', 'ranked', 'risky', 'full'] as const) {
            expect(points(strategy, 1, nothing)).toEqual({});
            expect(winnersOf({ strategy, correct: 1 }, nothing, 4)).toEqual([]);
        }
    });

    it('have winners even if they are worth nothing', () => {
        expect(points('most', 0)).toEqual({});
        expect(winnersOf({ strategy: 'most', correct: 0 }, COUNTS, 4)).toEqual(['a', 'b']);
        expect(winnersOf({ strategy: 'ranked', correct: 1 }, COUNTS, 4)).toEqual(['a', 'b']);
    });

    it('have a maximum', () => {
        expect(maxPointsForCounts({ strategy: 'most', correct: 2 }, 5, 4)).toBe(2);
        expect(maxPointsForCounts({ strategy: 'ranked', correct: 2 }, 5, 4)).toBe(3);
        expect(maxPointsForCounts({ strategy: 'each', correct: 2 }, 5, 4)).toBe(10);
        expect(maxPointsForCounts({ strategy: 'full', correct: 0 }, Infinity, 4)).toBe(0);
    });
});
