import { describe, expect, it } from 'vitest';
import { matchRules, mixedOrder, progressOf } from './match.ts';
import type { HostAction } from './round.ts';
import type { MatchRound } from './schema.ts';
import { contextOf, play } from './testing.ts';

const pair = (category: string, value: string) => ({ category: { text: category }, value: { text: value } });

const CARS: MatchRound = {
    kind: 'match',
    question: 'Which model belongs to which manufacturer?',
    pairs: [pair('Volkswagen', 'Golf'), pair('Opel', 'Corsa'), pair('Volkswagen', 'Polo')],
    categoryBaits: [{ text: 'Fiat' }],
    valueBaits: [{ text: 'Mustang' }],
};
const FIAT = 3;
const MUSTANG = 3;

/** Puts a value to a category and shows whether it is right. */
const put = (item: number, place: number): HostAction[] => [
    { type: 'place', move: { item, place } },
    { type: 'reveal' },
];
const OUT: HostAction[] = [
    { type: 'strike', playerId: 'b' },
    { type: 'strike', playerId: 'c' },
];

describe('a pair', () => {
    it('is right at every category that looks the same', () => {
        const context = contextOf(CARS);
        for (const place of [0, 2]) {
            expect(play(context, ...put(0, place)).solved).toEqual([{ item: 0, place }]);
        }
        const state = play(context, ...put(0, 2), ...put(2, 0), ...put(1, 1));
        expect(state).toMatchObject({ step: 'decided', strikes: {} });
    });

    it('is wrong at other categories, and the value can be chosen again', () => {
        const context = contextOf(CARS);
        const state = play(context, ...put(0, 1));
        expect(state).toMatchObject({ turn: 'b', solved: [], strikes: { a: 1 } });
        expect(matchRules.isPossible(CARS, state, { item: 0, place: 0 })).toBe(true);
    });

    it('can only be put to a free category', () => {
        const state = play(contextOf(CARS), ...put(1, 1));
        expect(matchRules.isPossible(CARS, state, { item: 0, place: 1 })).toBe(false);
        expect(matchRules.isPossible(CARS, state, { item: 1, place: 0 })).toBe(false);
        expect(matchRules.isPossible(CARS, state, { item: 4, place: 0 })).toBe(false);
        expect(matchRules.isPossible(CARS, state, { item: 0, place: 4 })).toBe(false);
    });
});

describe('a bait', () => {
    it('is always a mistake', () => {
        const context = contextOf(CARS);
        expect(play(context, ...put(MUSTANG, 0))).toMatchObject({ solved: [], strikes: { a: 1 } });
        expect(play(context, ...put(0, FIAT))).toMatchObject({ solved: [], strikes: { a: 1 } });
        expect(play(context, ...put(MUSTANG, FIAT))).toMatchObject({ solved: [], strikes: { a: 1 } });
    });

    it('can replace an item that looks the same, but only once', () => {
        const round = { ...CARS, categoryBaits: [{ text: 'opel ' }], valueBaits: [{ text: 'Corsa' }] };
        const context = contextOf(round);
        const state = play(context, ...put(3, 3));
        expect(state.solved).toEqual([{ item: 3, place: 3 }]);
        expect(matchRules.isRight(round, state, { item: 1, place: 1 })).toBe(false);
        expect(matchRules.missing(round, state)).toEqual([0, 2]);
    });
});

describe('after the decision', () => {
    it('everything that is missing gets its place, but no bait', () => {
        const state = play(contextOf(CARS), ...put(2, 0), ...OUT, { type: 'showAll' });
        expect(state.solved).toEqual([{ item: 2, place: 0 }]);
        expect(state.revealed).toEqual([
            { item: 0, place: 2 },
            { item: 1, place: 1 },
        ]);
    });

    it('can be shown one by one', () => {
        const actions: HostAction[] = [...OUT, { type: 'show', item: MUSTANG }, { type: 'show', item: 2 }];
        const state = play(contextOf(CARS), ...actions);
        expect(state.revealed).toEqual([{ item: 2, place: 2 }]);
    });
});

it('knows what has happened to each pair', () => {
    const state = play(contextOf(CARS), ...put(2, 0));
    expect(progressOf(CARS, state)).toEqual([
        { move: { item: 0, place: 2 }, isDone: false },
        { move: { item: 1, place: 1 }, isDone: false },
        { move: { item: 2, place: 0 }, isDone: true },
    ]);
});

it('mixes both sides in different ways', () => {
    const pairs = Array.from({ length: 20 }, (_, index) => pair(`c${index}`, `v${index}`));
    const order = mixedOrder({ ...CARS, pairs });
    expect(order).toEqual(mixedOrder({ ...CARS, pairs }));
    expect(order.categories).not.toEqual(order.values);
    expect(order.values.toSorted((a, b) => a - b)).toEqual([...Array(21).keys()]);
});
