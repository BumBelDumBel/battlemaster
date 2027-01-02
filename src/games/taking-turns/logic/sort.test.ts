import { describe, expect, it } from 'vitest';
import { canStartTiebreaker, type HostAction } from './round.ts';
import type { SortRound } from './schema.ts';
import { pileOf, solutionOf, sortedItems } from './sort.ts';
import { contextOf, play } from './testing.ts';

const SORT: SortRound = {
    kind: 'sort',
    question: 'Sort these films by their release',
    unitType: 'year',
    direction: 'ascending',
    reference: 1,
    items: [
        { text: 'Jaws', value: 1975 },
        { text: 'Alien', value: 1979 },
        { text: 'Speed', value: 1994 },
        { text: 'Up', value: 2009 },
    ],
};
const WITH_TIEBREAKER: SortRound = {
    ...SORT,
    tiebreaker: {
        release: 'oneByOne',
        items: [
            { text: 'Gravity', value: 2013 },
            { text: 'Rocky', value: 1976 },
        ],
    },
};

/** Places an item and shows whether it is right. */
const place = (item: number, at: number): HostAction[] => [
    { type: 'place', move: { item, place: at } },
    { type: 'reveal' },
];
const ALL_RIGHT = [...place(3, 1), ...place(0, 0), ...place(2, 2)];

describe('a right place', () => {
    it('only depends on the neighbors', () => {
        const context = contextOf(SORT);
        expect(sortedItems(SORT, play(context))).toEqual([1]);
        const state = play(context, ...ALL_RIGHT);
        expect(state.step).toBe('decided');
        expect(sortedItems(SORT, state)).toEqual([0, 1, 2, 3]);
        expect(state.strikes).toEqual({});
    });

    it('is different if the order is descending', () => {
        const context = contextOf({ ...SORT, direction: 'descending' });
        expect(play(context, ...place(3, 0))).toMatchObject({ solved: [{ item: 3, place: 0 }] });
        expect(play(context, ...place(3, 1))).toMatchObject({ solved: [], strikes: { a: 1 } });
    });

    it('can be on both sides of an equal value', () => {
        const items = [
            { text: 'A', value: 5 },
            { text: 'B', value: 5 },
            { text: 'C', value: 7 },
        ];
        const context = contextOf({ ...SORT, reference: 0, items });
        for (const at of [0, 1]) expect(play(context, ...place(1, at)).solved).toHaveLength(1);
    });

    it('works with dates', () => {
        const items = ['2001-05-09', '2001-05-10', '1999-12-31'].map((value) => ({ text: value, value }));
        const context = contextOf({ ...SORT, unitType: 'date', reference: 0, items });
        expect(play(context, ...place(1, 1), ...place(2, 0)).solved).toHaveLength(2);
    });
});

describe('a wrong place', () => {
    it('gives a strike, and the item goes back to the pile', () => {
        const state = play(contextOf(SORT), ...place(0, 1));
        expect(state).toMatchObject({ step: 'turn', turn: 'b', placed: null, strikes: { a: 1 } });
        expect(pileOf(SORT, state)).toContain(0);
    });
});

describe('something placed', () => {
    it('can be moved and taken back before it is revealed', () => {
        const context = contextOf(SORT);
        const moved = play(context, { type: 'place', move: { item: 0, place: 1 } }, ...place(0, 0));
        expect(moved.solved).toEqual([{ item: 0, place: 0 }]);
        const back = play(context, { type: 'place', move: { item: 0, place: 1 } }, { type: 'takeBack' });
        expect(back).toMatchObject({ step: 'turn', turn: 'a', placed: null, strikes: {} });
    });

    it('cannot be the reference, or be outside of the list', () => {
        const context = contextOf(SORT);
        expect(play(context, { type: 'place', move: { item: 1, place: 0 } }).placed).toBeNull();
        expect(play(context, { type: 'place', move: { item: 0, place: 2 } }).placed).toBeNull();
    });
});

describe('the pile', () => {
    it('is always in the same mixed order', () => {
        const state = play(contextOf(SORT));
        expect(pileOf(SORT, state).toSorted()).toEqual([0, 2, 3]);
        const later = play(contextOf(SORT), ...place(2, 1));
        expect(pileOf(SORT, later)).toEqual(pileOf(SORT, state).filter((item) => item !== 2));
    });
});

describe('after the decision', () => {
    const out: HostAction[] = [
        { type: 'strike', playerId: 'b' },
        { type: 'strike', playerId: 'c' },
    ];

    it('values are shown one by one, and missing items get their right place', () => {
        const context = contextOf(SORT);
        const state = play(
            context,
            ...place(3, 1),
            ...out,
            { type: 'show', item: 2 },
            { type: 'show', item: 0 },
        );
        expect(sortedItems(SORT, state)).toEqual([0, 1, 2, 3]);
        expect(state.values).toEqual([2, 0]);
        const all = play(context, ...place(3, 1), ...out, { type: 'showValue', item: 3 }, { type: 'finish' });
        expect(all.values.toSorted()).toEqual([0, 2, 3]);
        expect(sortedItems(SORT, all)).toEqual([0, 1, 2, 3]);
        expect(all.solved).toHaveLength(1);
    });

    it('the value of the reference is not hidden, and a missing item has to be shown first', () => {
        const context = contextOf(SORT);
        const actions: HostAction[] = [
            { type: 'showValue', item: 1 },
            { type: 'showValue', item: 0 },
        ];
        expect(play(context, ...out, ...actions).values).toEqual([]);
    });
});

describe('tiebreaker items', () => {
    it('are only possible if everything was placed, and nobody has won', () => {
        const context = contextOf(WITH_TIEBREAKER);
        expect(canStartTiebreaker(play(context, ...ALL_RIGHT), context)).toBe(true);
        const strikes: HostAction[] = [
            { type: 'strike', playerId: 'b' },
            { type: 'strike', playerId: 'c' },
        ];
        expect(canStartTiebreaker(play(context, ...strikes), context)).toBe(false);
        expect(canStartTiebreaker(play(context, ...ALL_RIGHT, ...strikes), context)).toBe(false);
        const without = contextOf(SORT);
        expect(canStartTiebreaker(play(without, ...ALL_RIGHT), without)).toBe(false);
    });

    it('are not needed if one player has the fewest strikes', () => {
        const context = contextOf({ ...WITH_TIEBREAKER, strikes: 2, nothingLeft: 'fewestStrikes' }, [
            'a',
            'b',
        ]);
        const state = play(context, ...place(0, 1), ...ALL_RIGHT);
        expect(state).toMatchObject({ step: 'decided', strikes: { a: 1 } });
        expect(canStartTiebreaker(state, context)).toBe(false);
    });

    it('are added to the list, and the same one stays after a mistake', () => {
        const context = contextOf(WITH_TIEBREAKER);
        const started = play(context, ...ALL_RIGHT, { type: 'startTiebreaker' });
        expect(started).toMatchObject({ step: 'turn', turn: 'a', hasTiebreaker: true });
        expect(pileOf(WITH_TIEBREAKER, started)).toEqual([4]);
        const wrong = play(context, ...ALL_RIGHT, { type: 'startTiebreaker' }, ...place(4, 0));
        expect(wrong).toMatchObject({ turn: 'b', strikes: { a: 1 } });
        expect(pileOf(WITH_TIEBREAKER, wrong)).toEqual([4]);
        const done = play(context, ...ALL_RIGHT, { type: 'startTiebreaker' }, ...place(4, 4), ...place(5, 1));
        expect(done.step).toBe('decided');
        expect(canStartTiebreaker(done, context)).toBe(false);
        expect(sortedItems(WITH_TIEBREAKER, done)).toEqual(solutionOf(WITH_TIEBREAKER));
    });

    it('can all be in the pile', () => {
        const all: SortRound = {
            ...SORT,
            tiebreaker: { release: 'allAtOnce', items: WITH_TIEBREAKER.tiebreaker?.items ?? [] },
        };
        const state = play(contextOf(all), ...ALL_RIGHT, { type: 'startTiebreaker' });
        expect(pileOf(all, state).toSorted()).toEqual([4, 5]);
    });

    it('are not shown if they were skipped', () => {
        const state = play(contextOf(WITH_TIEBREAKER), ...ALL_RIGHT, { type: 'finish' });
        expect(sortedItems(WITH_TIEBREAKER, state)).toEqual([0, 1, 2, 3]);
    });
});
