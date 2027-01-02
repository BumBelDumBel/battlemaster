import { expect, it } from 'vitest';
import { addItems, hasEqualItems, isEmptyItem, readRows, titleOf, type Item } from './items.ts';

it('compares items by what players see', () => {
    expect(hasEqualItems([{ text: 'Alien' }, { text: ' alien ' }])).toBe(true);
    expect(hasEqualItems([{ text: 'Alien' }, { text: 'Alien', image: 'alien.png' }])).toBe(false);
    expect(hasEqualItems([{}, { text: ' ' }])).toBe(false);
});

it('replaces empty items with new ones', () => {
    const rules = { isEmpty: isEmptyItem, create: (): Item => ({}), min: 2, max: 3 };
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((text): Item => ({ text }));
    expect(addItems([{}, a!, {}], [b!], rules)).toEqual([a, b]);
    expect(addItems([a!], [b!, c!, d!], rules)).toEqual([a, b, c]);
    expect(addItems([], [], rules)).toEqual([{}, {}]);
});

it('reads pasted rows', () => {
    expect(readRows('Alien | 1979\n\n  K2 ')).toEqual([['Alien', '1979'], ['K2']]);
});

it('removes only the extension of a file', () => {
    expect(['a.b.png', '.hidden', 'name'].map(titleOf)).toEqual(['a.b', '.hidden', 'name']);
});
