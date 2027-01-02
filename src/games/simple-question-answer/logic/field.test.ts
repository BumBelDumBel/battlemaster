import { describe, expect, it } from 'vitest';
import { readRows } from '@/domain/items.ts';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import { addCells, createGame, findProblems, listAssets, toCell } from './editing.ts';
import { cellKey, rowsOf } from './field.ts';
import { logic } from './index.ts';
import { limitsOf } from './judging.ts';
import { totalPoints, type HostAction, type PlayerAction, type RoundState } from './round.ts';
import type { FieldType, Game } from './schema.ts';

type Event = GameEvent<PlayerAction, HostAction>;
const host = (action: HostAction): Event => ({ from: 'host', action });
const type = (playerId: string, ...cells: string[]): Event => ({
    from: 'player',
    playerId,
    action: { type: 'draft', answer: { cells } },
});
const start = host({ type: 'startTimer', seconds: 120, autoLogin: false });
const close = host({ type: 'closeAnswering' });
const reveal = (index: number) => host({ type: 'reveal', index });
const revealAll = host({ type: 'revealAll' });
const finish = host({ type: 'showSolution' });

const CELLS: FieldType['cells'] = [
    {
        text: 'France',
        answer: 'Paris',
        answerMedia: [
            { type: 'image', value: 'paris.png' },
            { type: 'audio', value: 'anthem.mp3', autoStart: true },
        ],
    },
    { image: 'vw.png', answer: 'Volkswagen | VW' },
    { text: 'Italy', answer: 'Rome | Roma' },
];

function contextFor(changes: Partial<FieldType> = {}): RoundContext<Game> {
    return {
        game: {
            ...createGame('Game'),
            rounds: [
                {
                    question: [{ type: 'text', value: 'What is it?' }],
                    answerType: { type: 'field', columns: 2, cells: CELLS, ...changes },
                },
            ],
        },
        roundIndex: 0,
        players: ['a', 'b', 'c'].map((id) => ({ id, connected: true })),
        now: 0,
        roundPoints: {},
        moduleState: null,
    };
}
const play = (context: RoundContext<Game>, ...events: Event[]): RoundState =>
    events.reduce((state, event) => logic.reduce(state, event, context), logic.startRound(context));

describe('answering', () => {
    it('is locked until the host starts, and closes by itself', () => {
        const context = contextFor();
        expect(play(context, type('a', 'Paris', '', '')).drafts).toEqual({});
        const open = play(context, start);
        expect(open).toMatchObject({ isLocked: false, timer: { seconds: 120, autoLogin: true } });
    });

    it('needs a text for every cell, and shows others only the number', () => {
        const context = contextFor();
        expect(play(context, start, type('a', 'Paris')).drafts).toEqual({});
        const state = play(context, start, type('a', ' Paris ', ' ', 'Rom'));
        const view = logic.viewFor(state, 'b', context);
        expect(view.counts).toEqual({ a: 2, b: 0, c: 0 });
        expect(JSON.stringify(view)).not.toContain('Rom');
        const closed = logic.reduce(state, close, context);
        expect(closed.answers).toEqual({ a: { cells: ['Paris', '', 'Rom'] } });
        expect(play(context, start, type('a', ' ', '', ''), close).answers).toEqual({});
    });
});

describe('revealing', () => {
    const answered = [start, type('a', 'paris', 'vw', 'Mailand'), type('b', 'Lyon', '', 'ROMA'), close];

    it('shows one cell after another, without the others', () => {
        const context = contextFor();
        const state = play(context, ...answered, reveal(0));
        const view = logic.viewFor(state, 'c', context);
        expect(view).toMatchObject({ opened: 0, revealed: [0] });
        expect(view.shown).toEqual({ a: { cells: ['paris', '', ''] }, b: { cells: ['Lyon', '', ''] } });
        expect(view.parts.a).toEqual([{ result: 'right' }, { result: 'empty' }, { result: 'empty' }]);
        expect(view.parts.b?.[0]).toEqual({ result: 'wrong' });
        expect(logic.reduce(state, host({ type: 'closeCell' }), context)).toMatchObject({
            opened: null,
            revealed: [0],
        });
        // Nobody may change anything after seeing a solution.
        expect(logic.reduce(state, host({ type: 'reopen' }), context)).toBe(state);
    });

    it('opens a cell first, then shows the answers, and the solution at last', () => {
        const context = contextFor();
        const opened = play(context, ...answered, host({ type: 'openCell', index: 0 }));
        expect(logic.viewFor(opened, 'c', context)).toMatchObject({
            opened: 0,
            shownCells: [],
            revealed: [],
            shown: {},
            parts: {},
        });
        expect(opened.clips).toEqual({});
        const shown = logic.reduce(opened, host({ type: 'showCell' }), context);
        // Nobody knows yet who is right.
        expect(logic.viewFor(shown, 'c', context)).toMatchObject({
            shownCells: [0],
            revealed: [],
            shown: { a: { cells: ['paris', '', ''] }, b: { cells: ['Lyon', '', ''] } },
            parts: {},
        });
        const solved = logic.reduce(shown, reveal(0), context);
        expect(solved).toMatchObject({ opened: 0, shownCells: [0], revealed: [0] });
        const next = [host({ type: 'openCell', index: 2 }), host({ type: 'showCell' })].reduce(
            (state, event) => logic.reduce(state, event, context),
            solved,
        );
        const view = logic.viewFor(next, 'c', context);
        expect(view.shown.a).toEqual({ cells: ['paris', '', 'Mailand'] });
        expect(view.parts.a?.map(({ result }) => result)).toEqual(['right', 'empty', 'empty']);
        // Until then, answering can be opened again.
        expect(logic.reduce(shown, host({ type: 'reopen' }), context)).toMatchObject({
            step: 'answering',
            opened: null,
            shownCells: [],
        });
    });

    it('plays the media of a cell only while it is open', () => {
        const context = contextFor();
        const command = host({ type: 'clip', id: 'c0-1', command: 'play' });
        const closed = play(context, ...answered);
        expect(logic.reduce(closed, command, context)).toBe(closed);
        const open = logic.reduce(closed, reveal(0), context);
        expect(open.clips['c0-1']?.playing).toBe(true);
        const next = logic.reduce(open, reveal(1), context);
        expect(next.clips['c0-1']?.playing).toBe(false);
        // For the second time, it does not start by itself.
        const again = logic.reduce(next, reveal(0), context);
        expect(again.clips['c0-1']?.playing).toBe(false);
        expect(logic.reduce(again, command, context).clips['c0-1']?.playing).toBe(true);
    });

    it('ends when all cells are revealed and the host has corrected everything', () => {
        const context = contextFor();
        const partly = play(context, ...answered, reveal(0));
        expect(logic.reduce(partly, finish, context)).toBe(partly);
        const all = logic.reduce(partly, revealAll, context);
        expect(all).toMatchObject({ step: 'closed', revealed: [0, 1, 2], opened: null });
        expect(totalPoints(logic.reduce(all, finish, context))).toEqual({ a: 1 });
        const judge = (cell: number, text: string, verdict: boolean | null) =>
            host({ type: 'judgeText', key: cellKey(cell, text), verdict });
        const corrected = logic.reduce(all, judge(0, 'LYON', true), context);
        const both = logic.reduce(corrected, finish, context);
        expect(totalPoints(both)).toEqual({ a: 1, b: 1 });
        expect(logic.viewFor(both, 'c', context).shown.a).toEqual({ cells: ['paris', 'vw', 'Mailand'] });
        // The same text in another cell is not affected.
        const other = logic.reduce(all, judge(1, 'Lyon', true), context);
        expect(totalPoints(logic.reduce(other, finish, context))).toEqual({ a: 1 });
    });

    it.each([
        ['ranked', { a: 2, b: 1 }],
        ['each', { a: 2, b: 1 }],
    ] as const)('gives the points of %s', (strategy, points) => {
        const context = contextFor({ points: { strategy, correct: 1 } });
        expect(totalPoints(play(context, ...answered, revealAll, finish))).toEqual(points);
    });
});

describe('editing', () => {
    it('reads cells from a text, and replaces empty ones', () => {
        const read = readRows('France | Paris\n\nItaly|Rome | Roma\n | only\nSpain').map(toCell);
        expect(read).toEqual([
            { text: 'France', answer: 'Paris' },
            { text: 'Italy', answer: 'Rome | Roma' },
            { answer: 'only' },
            { text: 'Spain', answer: '' },
        ]);
        const kept = { text: 'X', answer: '' };
        expect(addCells([{ answer: '' }, kept], read)).toEqual([kept, ...read]);
        expect(addCells([], [])).toHaveLength(2);
        expect(
            addCells(
                Array.from({ length: 29 }, () => kept),
                read,
            ),
        ).toHaveLength(30);
    });

    it('finds problems and files', () => {
        const codes = (changes: Partial<FieldType>) =>
            findProblems(contextFor(changes).game).map(({ code }) => code);
        expect(codes({})).toEqual([]);
        expect(codes({ cells: [{ answer: '' }, ...CELLS] })).toEqual(['cellMissing', 'cellAnswerMissing']);
        const many = Array.from({ length: 30 }, () => ({ text: 'X', answer: 'X' }));
        expect(codes({ cells: many })).toEqual(['tinyCells']);
        expect(codes({ cells: many, columns: 8 })).toEqual([]);
        expect(listAssets(contextFor().game)).toEqual(['paris.png', 'anthem.mp3', 'vw.png']);
    });

    it('knows the rows, and the most possible points', () => {
        expect(rowsOf([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
        const { game } = contextFor({ points: { strategy: 'each', correct: 2 } });
        const [round] = game.rounds;
        expect(round && limitsOf(game, round, 3).maxGain).toBe(6);
    });
});
