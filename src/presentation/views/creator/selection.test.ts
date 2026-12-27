import { expect, it } from 'vitest';
import { selectAllRounds, selectRounds, type SelectedRounds } from './selection.ts';

const ORDER = ['a', 'b', 'c', 'd', 'e'];

/** Clicks one after another, e.g. 'b', 'ctrl d' or 'ctrl shift e'. */
function click(...clicks: string[]): string {
    let current: SelectedRounds | null = null;
    for (const text of clicks) {
        const modifiers = { add: text.includes('ctrl'), range: text.includes('shift') };
        current = selectRounds(ORDER, current, text.at(-1)!, modifiers);
    }
    return current?.roundKeys.join('') ?? '';
}

it('selects a single round without a key', () => {
    expect(click('b', 'ctrl d', 'c')).toBe('c');
    expect(click('shift c')).toBe('c');
});

it('adds and removes rounds with Ctrl, except for the last one', () => {
    expect(click('d', 'ctrl b')).toBe('bd');
    expect(click('d', 'ctrl b', 'ctrl d')).toBe('b');
    expect(click('d', 'ctrl d')).toBe('d');
});

it('selects a range with Shift, starting at the last click without Shift', () => {
    expect(click('b', 'shift d')).toBe('bcd');
    expect(click('c', 'shift e', 'shift a')).toBe('abc');
    expect(click('a', 'ctrl c', 'shift d')).toBe('cd');
});

it('adds a range with Ctrl and Shift', () => {
    expect(click('a', 'ctrl c', 'ctrl shift d')).toBe('acd');
});

it('starts at the first selected round if the start of the range is gone', () => {
    const current = { roundKeys: ['b', 'c'], anchor: 'gone' };
    expect(selectRounds(ORDER, current, 'd', { add: false, range: true }).roundKeys).toEqual(['b', 'c', 'd']);
});

it('selects all regular rounds first, and then the tiebreaker rounds', () => {
    expect(selectAllRounds(ORDER, 3, [])).toEqual(['a', 'b', 'c']);
    expect(selectAllRounds(ORDER, 3, ['a', 'd'])).toEqual(['a', 'b', 'c']);
    expect(selectAllRounds(ORDER, 3, ['a', 'b', 'c'])).toEqual(ORDER);
    expect(selectAllRounds(ORDER, 0, [])).toEqual(ORDER);
});
