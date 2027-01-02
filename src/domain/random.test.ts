import { describe, expect, it } from 'vitest';
import { seedOf, shuffledIndexes } from './random.ts';

describe('shuffledIndexes', () => {
    it('contains every index once, and is always the same for a seed', () => {
        const indexes = shuffledIndexes(8, seedOf('text'));
        expect(indexes.toSorted((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
        expect(shuffledIndexes(8, seedOf('text'))).toEqual(indexes);
        expect(shuffledIndexes(8, seedOf('other'))).not.toEqual(indexes);
    });
});
