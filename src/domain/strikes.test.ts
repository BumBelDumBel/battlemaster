import { describe, expect, it } from 'vitest';
import { addStrike, addStrikes, isLastStanding, playersLeft, strikeWinners, takeStrike } from './strikes.ts';

const ids = ['a', 'b', 'c'];

describe('strikes', () => {
    it('are counted until a player is out', () => {
        const once = addStrike({}, 'a', 2);
        expect(playersLeft(once, ids, 2)).toEqual(ids);
        const twice = addStrike(once, 'a', 2);
        expect(playersLeft(twice, ids, 2)).toEqual(['b', 'c']);
        expect(addStrike(twice, 'a', 2)).toBe(twice);
        expect(playersLeft(takeStrike(twice, 'a'), ids, 2)).toEqual(ids);
        expect(takeStrike(twice, 'b')).toBe(twice);
    });

    it('are not given if everyone would be out at once', () => {
        const before = { a: 1, b: 1, c: 2 };
        expect(addStrikes(before, ['a', 'b'], ids, 2)).toBe(before);
        expect(addStrikes(before, ['a'], ids, 2)).toEqual({ a: 2, b: 1, c: 2 });
        expect(addStrikes({}, ids, ids, 2)).toEqual({ a: 1, b: 1, c: 1 });
        expect(addStrikes({}, ['a'], ['a'], 1)).toEqual({ a: 1 });
    });

    it('end the round with the last one standing', () => {
        expect(isLastStanding({ a: 1 }, ids, 1)).toBe(false);
        expect(isLastStanding({ a: 1, b: 1 }, ids, 1)).toBe(true);
        expect(isLastStanding({}, ['a'], 1)).toBe(false);
        expect(isLastStanding({ a: 1 }, ['a'], 1)).toBe(true);
    });
});

describe('strikeWinners', () => {
    const standing = { strikes: {}, playerIds: ids, limit: 3, isNothingLeft: true } as const;

    it('is the last one standing', () => {
        const strikes = { a: 3, b: 2, c: 3 };
        for (const isNothingLeft of [true, false]) {
            expect(strikeWinners({ ...standing, strikes, isNothingLeft, nothingLeft: 'nobody' })).toEqual([
                'b',
            ]);
        }
    });

    it('depends on the setting if several are left', () => {
        const strikes = { a: 1, b: 3 };
        expect(strikeWinners({ ...standing, strikes, nothingLeft: 'nobody' })).toEqual([]);
        expect(strikeWinners({ ...standing, strikes, nothingLeft: 'everyone' })).toEqual(['a', 'c']);
        expect(strikeWinners({ ...standing, strikes, nothingLeft: 'fewestStrikes' })).toEqual(['c']);
        expect(strikeWinners({ ...standing, nothingLeft: 'fewestStrikes' })).toEqual(ids);
        expect(
            strikeWinners({ ...standing, strikes, isNothingLeft: false, nothingLeft: 'everyone' }),
        ).toEqual([]);
    });

    it('needs everything to be played by somebody alone', () => {
        const alone = { ...standing, playerIds: ['a'], nothingLeft: 'nobody' } as const;
        expect(strikeWinners(alone)).toEqual(['a']);
        expect(strikeWinners({ ...alone, isNothingLeft: false })).toEqual([]);
        expect(strikeWinners({ ...alone, strikes: { a: 3 } })).toEqual([]);
    });
});
