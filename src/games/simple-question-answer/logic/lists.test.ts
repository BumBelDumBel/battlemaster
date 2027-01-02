import { describe, expect, it } from 'vitest';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import { createGame, findProblems } from './editing.ts';
import { logic } from './index.ts';
import { limitsOf } from './judging.ts';
import { finishTexts, judgeTexts } from './lists.ts';
import { totalPoints, type HostAction, type PlayerAction, type RoundState } from './round.ts';
import type { Game, NameManyType } from './schema.ts';
import type { ListPoints } from './settings.ts';

type Event = GameEvent<PlayerAction, HostAction>;
const host = (action: HostAction): Event => ({ from: 'host', action });
const type = (playerId: string, texts: string[], unfinished?: string): Event => ({
    from: 'player',
    playerId,
    action: { type: 'draft', answer: { texts, ...(unfinished !== undefined && { unfinished }) } },
});
const logIn = (playerId: string, texts: string[]): Event => ({
    from: 'player',
    playerId,
    action: { type: 'answer', answer: { texts } },
});
const start = host({ type: 'startTimer', seconds: 60, autoLogin: true });
const close = host({ type: 'closeAnswering' });
const solve = host({ type: 'showSolution' });

const ENTRIES = ['Kenya', 'Kazakhstan', 'Kyrgyzstan | Kirghizia', 'Kiribati', 'Kosovo'];

function contextFor(
    changes: Partial<NameManyType> = {},
    answer: string[] | undefined = ENTRIES,
    now = 0,
): RoundContext<Game> {
    return {
        game: {
            ...createGame('Game'),
            rounds: [
                {
                    question: [{ type: 'text', value: 'Countries with K' }],
                    answerType: { type: 'nameMany', isComplete: true, ...changes },
                    answer,
                },
            ],
        },
        roundIndex: 0,
        players: ['a', 'b', 'c'].map((id) => ({ id, connected: true })),
        now,
        roundPoints: {},
        moduleState: null,
    };
}
const withStrategy = (strategy: ListPoints['strategy']) => contextFor({ points: { strategy, correct: 1 } });

const play = (context: RoundContext<Game>, ...events: Event[]): RoundState =>
    events.reduce((state, event) => logic.reduce(state, event, context), logic.startRound(context));

describe('the locked start', () => {
    it('ignores everything until the host starts the timer', () => {
        const context = contextFor();
        const locked = play(context, type('a', ['Kenya']));
        expect(locked.drafts).toEqual({});
        expect(logic.viewFor(locked, 'a', context).isLocked).toBe(true);
        const open = logic.reduce(locked, start, context);
        expect(open.timer).toMatchObject({ seconds: 60, autoLogin: true });
        expect(logic.reduce(open, type('a', ['Kenya']), context).drafts).toEqual({ a: { texts: ['Kenya'] } });
    });

    it('can start with the round, and is over when the time is up', () => {
        const settings = { timer: { start: 'round', seconds: 90 } } as const;
        const context = contextFor(settings);
        const state = play(context, type('a', ['Kenya'], 'Kosovo'));
        expect(state.isLocked).toBe(false);
        expect(logic.nextEventAt?.(state)).toBe(90_000);
        const later = contextFor(settings, ENTRIES, 91_000);
        const closed = logic.reduce(state, { from: 'system' }, later);
        expect(closed.step).toBe('closed');
        // What was still in the field also counts.
        expect(closed.answers).toEqual({ a: { texts: ['Kenya', 'Kosovo'] } });
    });

    it('also exists for other types that are logged in', () => {
        const context = contextFor();
        const [round] = context.game.rounds;
        if (!round) throw new Error('There is no round');
        const timer = { start: 'round', seconds: 30, autoLogin: false } as const;
        const game: Game = {
            ...context.game,
            rounds: [{ question: round.question, answerType: { type: 'input', timer }, answer: 'x' }],
        };
        const state = play(
            { ...context, game },
            {
                from: 'player',
                playerId: 'a',
                action: { type: 'answer', answer: { text: 'x' } },
            },
        );
        expect(state.timer).toEqual({ since: 0, seconds: 30, autoLogin: false });
        expect(state.answers).toEqual({ a: { text: 'x' } });
    });
});

describe('typing', () => {
    it('can only be logged in without a timer', () => {
        expect(play(contextFor(), start, logIn('a', ['Kenya'])).answers).toEqual({});
        const context = contextFor({ timer: { start: 'none', seconds: 60 } });
        expect(play(context, logIn('a', ['Kenya'])).answers).toEqual({ a: { texts: ['Kenya'] } });
    });

    it('shows everyone the number, but not the texts', () => {
        const context = contextFor();
        const state = play(context, start, type('b', ['Kenya', 'Korea'], 'Kos'));
        const view = logic.viewFor(state, 'a', context);
        expect(view.counts).toEqual({ a: 0, b: 2, c: 0 });
        expect(JSON.stringify(view)).not.toContain('Korea');
    });

    it('accepts what was on its way when answering was closed', () => {
        const state = play(contextFor(), start, type('a', ['Kenya']), close, type('a', ['Kenya'], 'Kosovo'));
        expect(state.answers).toEqual({ a: { texts: ['Kenya', 'Kosovo'] } });
    });

    it('leaves out equal texts, and an unfinished one that could cost points', () => {
        const answer = { texts: ['Kenya', 'kenya', 'Kosovo'], unfinished: 'Ki' };
        expect(finishTexts(answer, { strategy: 'most' })).toEqual({ texts: ['Kenya', 'Kosovo', 'Ki'] });
        expect(finishTexts(answer, { strategy: 'full' })).toEqual({ texts: ['Kenya', 'Kosovo'] });
        expect(finishTexts({ texts: [], unfinished: ' ' }, { strategy: 'most' })).toBeNull();
    });
});

describe('judging', () => {
    it('knows other spellings, and counts an entry only once', () => {
        const verdicts = { kasachstan: 1, korea: true };
        expect(
            judgeTexts(ENTRIES, ['KIRGHIZIA', 'kyrgyzstan', 'Kasachstan', 'Korea', 'Kongo'], verdicts),
        ).toEqual([
            { result: 'right', entry: 2 },
            { result: 'repeated', entry: 2 },
            { result: 'right', entry: 1 },
            { result: 'right' },
            { result: 'wrong' },
        ]);
    });

    it('applies to everyone with the same text, and can be taken back', () => {
        const context = contextFor();
        const closed = play(context, start, type('a', ['Korea']), type('b', ['korea', 'Kenya']), close);
        const judged = logic.reduce(
            closed,
            host({ type: 'judgeText', key: 'korea', verdict: true }),
            context,
        );
        const shown = logic.reduce(judged, host({ type: 'showAnswers' }), context);
        expect(logic.viewFor(shown, 'c', context).parts).toEqual({
            a: [{ result: 'right' }],
            b: [{ result: 'right' }, { result: 'right', entry: 0 }],
        });
        // Without a decision, an answer is neither right nor wrong for the players.
        const open = logic.reduce(closed, host({ type: 'showAnswers' }), context);
        expect(logic.viewFor(open, 'c', context).parts).toEqual({
            a: [{ result: 'open' }],
            b: [{ result: 'open' }, { result: 'right', entry: 0 }],
        });
        expect(logic.viewFor(logic.reduce(open, solve, context), 'c', context).parts.a).toEqual([
            { result: 'wrong' },
        ]);
        const undone = logic.reduce(shown, host({ type: 'judgeText', key: 'korea', verdict: null }), context);
        expect(totalPoints(logic.reduce(undone, solve, context))).toEqual({ b: 1 });
        // Afterwards, it is too late.
        const solved = logic.reduce(shown, solve, context);
        expect(solved.step).toBe('finished');
        expect(logic.reduce(solved, host({ type: 'judgeText', key: 'korea', verdict: false }), context)).toBe(
            solved,
        );
    });

    it.each([
        ['most', { a: 1 }],
        ['ranked', { a: 2, b: 1 }],
        ['each', { a: 3, b: 2 }],
        ['full', { a: 2, b: 2 }],
    ] as const)('gives the points of %s', (strategy, points) => {
        const state = play(
            withStrategy(strategy),
            start,
            type('a', ['Kenya', 'Kosovo', 'Kiribati', 'Kongo']),
            type('b', ['Kenya', 'Kosovo']),
            type('c', ['Korea']),
            close,
            solve,
        );
        expect(totalPoints(state)).toEqual(points);
    });

    it('has to be complete before the solution if a wrong answer takes everything', () => {
        const context = withStrategy('risky');
        const closed = play(context, start, type('a', ['Kenya', 'Kongo']), type('b', ['Kenya']), close);
        expect(logic.reduce(closed, solve, context)).toBe(closed);
        const judged = logic.reduce(
            closed,
            host({ type: 'judgeText', key: 'kongo', verdict: false }),
            context,
        );
        expect(totalPoints(logic.reduce(judged, solve, context))).toEqual({ b: 1 });
    });
});

describe('a list', () => {
    const limits = (context: RoundContext<Game>) => {
        const [round] = context.game.rounds;
        if (!round) throw new Error('There is no round');
        return limitsOf(context.game, round, 3).maxGain;
    };
    const codes = (context: RoundContext<Game>) => findProblems(context.game).map(({ code }) => code);

    it('limits the points only if it is complete', () => {
        expect(limits(withStrategy('each'))).toBe(5);
        expect(limits(contextFor({ isComplete: false, points: { strategy: 'each', correct: 1 } }))).toBe(
            Infinity,
        );
        expect(limits(contextFor({ isComplete: false }))).toBe(1);
    });

    it('can only be empty if it is not complete', () => {
        expect(codes(contextFor({}, []))).toEqual(['answerMissing']);
        expect(codes(contextFor({ isComplete: false }, []))).toEqual([]);
        expect(codes(contextFor({}, [...ENTRIES, 'kenya']))).toEqual(['equalEntries']);
        expect(
            codes(
                contextFor(
                    {},
                    Array.from({ length: 201 }, (_, index) => String(index)),
                ),
            ),
        ).toEqual(['tooManyEntries']);
    });
});
