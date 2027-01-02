import { describe, expect, it } from 'vitest';
import { acceptedRange, isGrowing, isWithin, suggestTolerances } from './tolerance.ts';

describe('tolerance', () => {
    it('includes its border', () => {
        expect([1967, 1968, 1971, 1974, 1975].map((year) => isWithin(year, 1971, 3))).toEqual([
            false,
            true,
            true,
            true,
            false,
        ]);
        // 1.1 - 1 is slightly more than 0.1 for a computer.
        expect(isWithin(1.1, 1, 0.1)).toBe(true);
        expect(isWithin(1.1001, 1, 0.1)).toBe(false);
        expect(isWithin(-44, -44, 0)).toBe(true);
        expect(isWithin(999_999_999_999_999, 999_999_999_999_998, 0)).toBe(false);
    });

    it('has a range without rounding errors', () => {
        expect(acceptedRange(1971, 3)).toEqual([1968, 1974]);
        expect(acceptedRange(0.3, 0.1)).toEqual([0.2, 0.4]);
    });

    it('has to grow', () => {
        expect(isGrowing([0, 1, 5])).toBe(true);
        expect(isGrowing([0, 1, 1])).toBe(false);
        expect(isGrowing([2, 1])).toBe(false);
    });

    it('is suggested in simple numbers', () => {
        expect(suggestTolerances(828)).toEqual([0, 8, 17, 25, 40, 80, 120]);
        expect(suggestTolerances(-50)).toEqual([0, 1, 2, 3, 5, 8]);
        expect(suggestTolerances(84_000_000)).toEqual([
            0, 800_000, 1_700_000, 2_500_000, 4_000_000, 8_000_000, 13_000_000,
        ]);
        // Whole numbers would leave nothing.
        expect(suggestTolerances(3)).toEqual([0, 0.03, 0.06, 0.09, 0.15, 0.3, 0.45]);
        expect(suggestTolerances(1.5)[1]).toBe(0.015);
    });

    it('always grows when it is suggested', () => {
        for (let target = 0.5; target < 2000; target += 0.5) {
            expect(isGrowing(suggestTolerances(target)), String(target)).toBe(true);
        }
    });
});
