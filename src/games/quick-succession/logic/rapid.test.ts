import { describe, expect, it } from 'vitest';
import type { HostAction } from './actions.ts';
import { rapidViewSchema, type RapidState, type RapidView } from './rapid.ts';
import { describeEvents } from './log.ts';
import { moduleStateAfter, roundLimits } from './round.ts';
import type { RapidRound } from './schema.ts';
import { gameOf, TestRound } from './testing.ts';

const QUESTIONS = [
    { text: 'The sun is a star', answer: true },
    { text: 'Sharks are mammals', answer: false },
    { text: 'Water is wet', answer: true },
    { text: 'Penguins can fly', answer: false },
];
const ROUND: RapidRound = { kind: 'rapid', questions: QUESTIONS, end: { type: 'round' } };
const START: HostAction = { type: 'start' };
const CONTINUE: HostAction = { type: 'continue' };
const PAUSE: HostAction = { type: 'pause', isOn: true };
const answer = (question: number, value: boolean) => ({ type: 'answer', question, value }) as const;
/** Seconds for a question with the time for late answers, and then for the solution. */
const QUESTION = 5500;
const REVEAL = 2000;

const started = (changes: Partial<RapidRound> = {}, ids?: string[]) =>
    new TestRound({ ...ROUND, ...changes }, ids).host(START).wait(3000);
const stateOf = (round: TestRound) => round.state as RapidState;
const viewOf = (round: TestRound, id?: string) => round.view(id) as RapidView;

describe('the course of a round', () => {
    it('shows the solution by itself, and goes on with the next question', () => {
        const round = started({ strikes: 3 });
        expect(round.state).toMatchObject({ step: 'item', position: 0 });
        expect(round.wait(QUESTION - 1).step).toBe('item');
        expect(round.wait(1).step).toBe('reveal');
        expect(round.wait(REVEAL - 1).step).toBe('reveal');
        expect(round.wait(1).state).toMatchObject({ step: 'item', position: 1 });
    });

    it('reveals right away if everyone has answered', () => {
        const round = started().player('a', answer(0, true)).player('b', answer(0, true));
        expect(round.step).toBe('item');
        expect(round.player('c', answer(0, true)).step).toBe('reveal');
        expect(stateOf(round).strikes).toEqual({});
    });

    it('does not wait for players who are out or not connected', () => {
        const round = started()
            .player('a', answer(0, true))
            .player('b', answer(0, true))
            .player('c', answer(0, false))
            .wait(REVEAL);
        expect(round.state).toMatchObject({ step: 'item', position: 1, strikes: { c: 1 } });
        // Whoever is out cannot answer anymore.
        expect(stateOf(round.player('c', answer(1, false))).answers).toEqual({});
        round.player('a', answer(1, false)).connect('b', false);
        expect(round.step).toBe('reveal');
    });

    it('only counts the first choice, or the last one at the end of the time', () => {
        const first = started().player('a', answer(0, false), answer(0, true));
        expect(stateOf(first).answers).toEqual({ a: false });
        const last = started({ answering: 'untilTime' }, ['a', 'b'])
            .player('a', answer(0, false), answer(0, true))
            .player('b', answer(0, true));
        expect(last.state).toMatchObject({ step: 'item', answers: { a: true, b: true } });
        expect(last.wait(QUESTION).state).toMatchObject({ step: 'reveal', strikes: {} });
    });

    it('accepts an answer that arrives a bit late, but never for another question', () => {
        const round = started({ strikes: 3 }).wait(5400).player('a', answer(0, true));
        expect(stateOf(round).answers).toEqual({ a: true });
        round.wait(100).player('b', answer(0, true));
        expect(stateOf(round).results.at(-1)).toMatchObject({ answers: { a: true }, wrong: ['b', 'c'] });
        round.wait(REVEAL).player('b', answer(0, true), answer(2, true));
        expect(stateOf(round)).toMatchObject({ position: 1, answers: {} });
    });
});

describe('strikes', () => {
    it('leave the last one standing, who wins', () => {
        const round = started().player('a', answer(0, true)).player('b', answer(0, false)).wait(QUESTION);
        // No answer is a mistake as well.
        expect(round.state).toMatchObject({ step: 'reveal', strikes: { b: 1, c: 1 } });
        expect(round.wait(REVEAL).state).toMatchObject({ step: 'finished', pointChanges: [{ a: 1 }] });
    });

    it('are not given if everyone would be out', () => {
        const round = started({}, ['a', 'b']).wait(QUESTION);
        expect(round.state).toMatchObject({ step: 'reveal', strikes: {}, isSpared: true });
        expect(round.wait(REVEAL).state).toMatchObject({ step: 'item', position: 1, isSpared: false });
    });

    it('are not given for missing answers after losing the connection during the question', () => {
        const round = started({ strikes: 2 }).connect('a', false).wait(QUESTION);
        expect(round.state).toMatchObject({ strikes: { b: 1, c: 1 } });
        // The host decides to go on without them.
        round.wait(REVEAL);
        expect(round.step).toBe('paused');
        round.host(CONTINUE).wait(3000);
        round.player('b', answer(1, false)).player('c', answer(1, false)).wait(QUESTION);
        expect(stateOf(round).strikes).toEqual({ a: 1, b: 1, c: 1 });
    });

    it('can be corrected in a pause, and bring players back', () => {
        const round = started({}, ['a', 'b']).player('a', answer(0, true)).host(PAUSE);
        round.host({ type: 'strike', playerId: 'a' });
        expect(stateOf(round).strikes).toEqual({});
        round.wait(QUESTION + REVEAL);
        // The round would be decided otherwise.
        expect(round.state).toMatchObject({ step: 'paused', position: 1, strikes: { b: 1 } });
        round.host({ type: 'takeStrike', playerId: 'b' }, CONTINUE);
        expect(round.wait(3000).state).toMatchObject({ step: 'item', position: 1, strikes: { b: 0 } });
    });

    it('end the round after a pause if nothing was corrected', () => {
        const round = started({}, ['a', 'b'])
            .player('a', answer(0, true))
            .host(PAUSE)
            .wait(QUESTION + REVEAL);
        expect(round.host(CONTINUE).state).toMatchObject({ step: 'finished', pointChanges: [{ a: 1 }] });
    });
});

describe('if nothing is left', () => {
    const SHORT = { questions: QUESTIONS.slice(0, 1), strikes: 2 as const };
    const played = (changes: Partial<RapidRound>) =>
        started({ ...SHORT, ...changes })
            .player('a', answer(0, true))
            .player('b', answer(0, true))
            .wait(QUESTION + REVEAL);

    it('the setting decides who gets points', () => {
        expect(played({}).state).toMatchObject({ step: 'finished', pointChanges: [] });
        expect(played({ nothingLeft: 'everyone' }).state.pointChanges).toEqual([{ a: 1, b: 1, c: 1 }]);
        expect(played({ nothingLeft: 'fewestStrikes', points: 2 }).state.pointChanges).toEqual([
            { a: 2, b: 2 },
        ]);
    });

    it('a single player gets the points, but not if they are out', () => {
        const alone = started({ questions: QUESTIONS.slice(0, 1) }, ['a']).player('a', answer(0, true));
        expect(alone.wait(REVEAL).state).toMatchObject({ step: 'finished', pointChanges: [{ a: 1 }] });
        const wrong = started({}, ['a']).player('a', answer(0, false)).wait(REVEAL);
        expect(wrong.state).toMatchObject({ step: 'finished', pointChanges: [] });
    });
});

describe('the shared list', () => {
    const shared = Array.from({ length: 5 }, (_, index) => ({ text: `Shared ${index}`, answer: true }));
    const onPool = (round: RapidRound, moduleState: unknown = null) => {
        const game = gameOf([round], { pool: { rapidQuestions: shared } });
        return new TestRound(round, ['a', 'b'], { game, moduleState });
    };
    const after = (round: TestRound) => moduleStateAfter(round.state, round.context);

    it('continues where the last round has stopped, and every shown question is used up', () => {
        const round = onPool({ kind: 'rapid', questions: [], end: { type: 'pool' } }, { poolPosition: 2 });
        expect(after(round)).toEqual({ poolPosition: 2 });
        round.host(START).wait(3000);
        expect(after(round)).toEqual({ poolPosition: 3 });
        round.player('a', answer(0, true)).wait(QUESTION + REVEAL);
        expect(round.step).toBe('finished');
        expect(after(round)).toEqual({ poolPosition: 3 });
    });

    it('only follows after the own questions, up to the limit', () => {
        const round = onPool({
            kind: 'rapid',
            questions: QUESTIONS.slice(0, 1),
            end: { type: 'pool', max: 1 },
        });
        round.host(START).wait(3000);
        expect(after(round)).toEqual({ poolPosition: 0 });
        round.wait(QUESTION + REVEAL);
        expect(after(round)).toEqual({ poolPosition: 1 });
        expect(round.wait(QUESTION + REVEAL).step).toBe('finished');
    });

    it('can be skipped before the start, but not completely', () => {
        const skip: HostAction = { type: 'skip', isBack: false };
        const round = onPool({ kind: 'rapid', questions: [], end: { type: 'pool' } });
        round.host(skip, skip, { type: 'skip', isBack: true });
        expect(round.state).toMatchObject({ step: 'ready', skipped: 1, position: 1 });
        expect(after(round)).toEqual({ poolPosition: 1 });
        round.host(skip, skip, skip, skip, skip, skip);
        expect(round.state).toMatchObject({ skipped: 4 });
        round.host(START, skip);
        expect(round.state).toMatchObject({ step: 'countdown', skipped: 4 });
        round.wait(3000);
        expect(after(round)).toEqual({ poolPosition: 5 });
    });
});

describe('what players know', () => {
    it('is neither the solution nor what others have answered before the reveal', () => {
        const round = started({ strikes: 3 }).player('b', answer(0, false));
        const view = viewOf(round);
        expect(view).toMatchObject({ answered: ['b'], ownAnswer: null, result: null, results: null });
        expect(JSON.stringify(view)).not.toMatch(/false,"?solution|solution/);
        expect(rapidViewSchema.parse(view)).toEqual(view);
        expect(viewOf(round, 'b').ownAnswer).toBe(false);
        round.wait(QUESTION);
        expect(viewOf(round).result).toEqual({
            question: 0,
            answers: { b: false },
            solution: true,
            wrong: ['a', 'b', 'c'],
        });
    });

    it('is everything that was shown as soon as the round is over', () => {
        const round = started({ strikes: 3 }).wait(QUESTION + REVEAL);
        round.host({ type: 'endRound' });
        expect(viewOf(round)).toMatchObject({ step: 'finished', points: {}, results: [{ question: 0 }] });
        expect(viewOf(round).results).toHaveLength(1);
    });
});

it('describes what has happened for the log', () => {
    const before = started({}, ['a', 'b']).player('a', answer(0, true));
    const after = started({}, ['a', 'b']).player('a', answer(0, true)).wait(QUESTION);
    expect(describeEvents(before.state, after.state, { from: 'system' }, after.context)).toEqual([
        { kind: 'round', code: 'wasTrue', values: { item: 'The sun is a star' } },
        { kind: 'players', code: 'mistake', playerIds: ['b'] },
        { kind: 'players', code: 'out', playerIds: ['b'] },
    ]);
});

it('can only be won once', () => {
    const game = gameOf([{ ...ROUND, points: 3 }]);
    expect(roundLimits(game, 0, 4)).toEqual({ maxGain: 3, maxLoss: 0, rightAnswer: 3 });
});
