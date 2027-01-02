import { describe, expect, it } from 'vitest';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import { createGame, findProblems, listAssets } from './editing.ts';
import { logic } from './index.ts';
import { limitsOf } from './judging.ts';
import { isInOrder, startOrderOf } from './order.ts';
import { totalPoints, type HostAction, type PlayerAction, type RoundState } from './round.ts';
import { gameSchema, type Game, type OrderType } from './schema.ts';

type Event = GameEvent<PlayerAction, HostAction>;
const host = (action: HostAction): Event => ({ from: 'host', action });
const logIn = (playerId: string, order: number[]): Event => ({
    from: 'player',
    playerId,
    action: { type: 'answer', answer: { order } },
});
const draft = (playerId: string, order: number[] | null): Event => ({
    from: 'player',
    playerId,
    action: { type: 'draft', answer: order && { order } },
});
const close = host({ type: 'closeAnswering' });
const reveal = (index: number) => host({ type: 'reveal', index });

const ITEMS = [{ text: 'Alien', detail: '1979' }, { image: 'jaws.png' }, { text: 'Speed' }, { text: 'Up' }];

function contextFor(changes: Partial<OrderType> = {}): RoundContext<Game> {
    return {
        game: {
            ...createGame('Game'),
            rounds: [
                {
                    question: [{ type: 'text', value: 'Sort these films' }],
                    answerType: { type: 'order', items: ITEMS, ...changes },
                },
            ],
        },
        roundIndex: 0,
        // One of them is not there at the moment.
        players: ['a', 'b', 'c'].map((id) => ({ id, connected: id !== 'c' })),
        now: 0,
        roundPoints: {},
        moduleState: null,
    };
}

const play = (context: RoundContext<Game>, ...events: Event[]): RoundState =>
    events.reduce((state, event) => logic.reduce(state, event, context), logic.startRound(context));

describe('the start order', () => {
    it('is the same for everyone, and never the solution', () => {
        for (let count = 3; count <= 8; count++) {
            for (let attempt = 0; attempt < 200; attempt++) {
                const items = Array.from({ length: count }, (_, index) => ({ text: `${attempt}-${index}` }));
                const order = startOrderOf({ items });
                expect(order.toSorted((a, b) => a - b)).toEqual(items.map((_, index) => index));
                expect(order).not.toEqual(items.map((_, index) => index));
                expect(startOrderOf({ items })).toEqual(order);
            }
        }
    });

    it('is the answer of whoever does nothing', () => {
        const context = contextFor();
        const start = { order: startOrderOf({ items: ITEMS }) };
        const open = logic.startRound(context);
        expect(logic.viewFor(open, 'b', context)).toMatchObject({ ownDraft: start, answered: [] });
        // It cannot be taken away.
        expect(play(context, draft('b', null)).drafts.b).toEqual(start);
        const closed = play(context, logIn('a', [0, 1, 2, 3]), close);
        expect(closed.answers).toEqual({ a: { order: [0, 1, 2, 3] }, b: start, c: start });
    });
});

describe('an order', () => {
    it('has to contain every item once', () => {
        const context = contextFor();
        for (const order of [[0, 1, 2], [0, 1, 2, 2], [0, 1, 2, 4], []]) {
            expect(play(context, logIn('a', order)).answers).toEqual({});
        }
    });

    it('is revealed place by place, and then gives points', () => {
        const context = contextFor();
        const closed = play(
            context,
            logIn('a', [0, 1, 2, 3]),
            logIn('b', [0, 1, 3, 2]),
            close,
            host({ type: 'showAnswer', playerId: 'b' }),
        );
        const view = logic.viewFor(closed, 'a', context);
        expect(Object.keys(view.shown)).toEqual(['b']);
        expect(view).toMatchObject({ revealed: [], solution: null });

        // Nobody can hide anymore as soon as there is something to compare with.
        const first = logic.reduce(closed, reveal(2), context);
        expect(Object.keys(logic.viewFor(first, 'a', context).shown).sort()).toEqual(['a', 'b', 'c']);
        expect(first).toMatchObject({ step: 'closed', revealed: [2] });
        expect(logic.reduce(first, reveal(2), context)).toBe(first);
        expect(logic.reduce(first, reveal(4), context)).toBe(first);
        expect(logic.reduce(first, host({ type: 'reopen' }), context)).toBe(first);

        const last = [0, 3, 1].reduce((state, index) => logic.reduce(state, reveal(index), context), first);
        expect(last).toMatchObject({ step: 'finished', correct: ['a'] });
        expect(totalPoints(last)).toEqual({ a: 1 });
    });

    it('can give points for the most, or for each right place', () => {
        const events = [logIn('a', [0, 1, 3, 2]), logIn('b', [0, 2, 3, 1]), logIn('c', [1, 2, 3, 0]), close];
        const solved = host({ type: 'showSolution' });
        expect(totalPoints(play(contextFor(), ...events, solved))).toEqual({});
        const most = contextFor({ points: { strategy: 'most', correct: 3 } });
        expect(totalPoints(play(most, ...events, solved))).toEqual({ a: 3 });
        const each = contextFor({ points: { strategy: 'each', correct: 1 } });
        expect(totalPoints(play(each, ...events, solved))).toEqual({ a: 2, b: 1 });
    });

    it('gives nothing if the round is ended early, but shows everything', () => {
        const context = contextFor();
        const state = play(context, logIn('a', [0, 1, 2, 3]), host({ type: 'endRound' }));
        expect(totalPoints(state)).toEqual({});
        expect(Object.keys(logic.viewFor(state, 'b', context).shown)).toHaveLength(3);
    });

    it('has limits', () => {
        const limits = (context: RoundContext<Game>) => limitsOf(context.game, context.game.rounds[0]!, 3);
        expect(limits(contextFor())).toEqual({ maxGain: 1, maxLoss: 0, rightAnswer: 1 });
        const each = contextFor({ points: { strategy: 'each', correct: 2 } });
        expect(limits(each)).toEqual({ maxGain: 8, maxLoss: 0, rightAnswer: 8 });
    });
});

describe('editing an order', () => {
    it('finds missing and equal items', () => {
        const { game } = contextFor({ startLabel: 'oldest', endLabel: 'newest' });
        expect(gameSchema.parse(game)).toEqual(game);
        expect(findProblems(game)).toEqual([]);
        expect(listAssets(game)).toEqual(['jaws.png']);
        const codes = (items: OrderType['items']) =>
            findProblems(contextFor({ items }).game).map(({ code }) => code);
        expect(codes([{}, {}, { text: 'a' }])).toEqual(['itemMissing']);
        expect(codes([{ text: 'A' }, { text: ' a' }, { text: 'b' }])).toEqual(['equalItems']);
        expect(
            codes([
                { text: 'a', detail: '1979' },
                { text: 'b', detail: '1975' },
                { text: 'c', detail: '1994' },
            ]),
        ).toEqual(['itemsNotInOrder']);
        expect(codes([{ image: 'a.png' }, { image: 'a.png', text: 'a' }, { text: 'a' }])).toEqual([]);
    });
});

describe('the values of an order', () => {
    it.each([
        ['rising', ['1975', '1979', '1994'], true],
        ['falling', ['8 849 m', '8 611 m', '999 m'], true],
        ['equal ones', ['5', '5', '7'], true],
        ['mixed up', ['1975', '1994', '1979'], false],
        ['large numbers', ['1,200,000', '900,000', '1 000 000'], false],
        ['decimals', ['2.9 billion $', '2,8 billion $', '2.5 billion $'], true],
        ['dates', ['24.12.1999', '1.1.2000', '2000-01-02'], true],
        ['mixed up dates', ['1.1.2000', '24.12.1999', '2000-01-02'], false],
        ['negative numbers', ['-10 °C', '-5 °C', '3 °C'], true],
        ['different units', ['900 g', '1 kg', '2 kg'], true],
        ['missing ones', ['1975', '', 'unknown', '1979', '1977'], false],
        ['only texts', ['red', 'blue', 'F16'], true],
    ] as const)('compares %s', (_, details, expected) => {
        expect(isInOrder(details)).toBe(expected);
    });
});
