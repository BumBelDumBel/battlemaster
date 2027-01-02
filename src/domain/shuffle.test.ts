import { expect, it } from 'vitest';
import { shuffled } from './shuffle.ts';

it('keeps everything in another order', () => {
    const items = ['a', 'b', 'c', 'd'];
    expect(shuffled(items, () => 0)).toEqual(['b', 'c', 'd', 'a']);
    expect(shuffled(items, (limit) => limit - 1)).toEqual(items);
    expect(items).toEqual(['a', 'b', 'c', 'd']);
    expect(shuffled([], () => 0)).toEqual([]);
});
