import { describe, expect, it } from 'vitest';
import type { Choice, HostAction } from './actions.ts';
import { higherLowerViewSchema, type HigherLowerState, type HigherLowerView } from './higherLower.ts';
import { describeEvents } from './log.ts';
import { roundLimits, strikeOptions } from './round.ts';
import type { HigherLowerRound } from './schema.ts';
import { gameOf, TestRound } from './testing.ts';

const ROUND: HigherLowerRound = {
    kind: 'higherLower',
    question: 'Which country has more inhabitants?',
    unitType: 'number',
    items: [
        { text: 'France', value: 68 },
        { text: 'Italy', value: 59 },
        { text: 'Germany', value: 84 },
        { text: 'Iceland', value: 84 },
    ],
};
const REVEAL: HostAction = { type: 'reveal' };
const NEXT: HostAction = { type: 'next' };
const draft = (item: number, value: Choice) => ({ type: 'choose', item, value, isFinal: false }) as const;
const login = (item: number, value: Choice) => ({ type: 'choose', item, value, isFinal: true }) as const;

const play = (changes: Partial<HigherLowerRound> = {}, ids?: string[]) =>
    new TestRound({ ...ROUND, ...changes }, ids);
const stateOf = (round: TestRound) => round.state as HigherLowerState;
const viewOf = (round: TestRound, id?: string) => round.view(id) as HigherLowerView;

describe('the course of a round', () => {
    it('starts with the first two items, and only goes on with the host', () => {
        const round = play({ strikes: 3 });
        expect(round.wait(600_000).state).toMatchObject({ step: 'choosing', position: 1, timer: null });
        expect(round.host(NEXT).state).toMatchObject({ step: 'choosing', position: 1 });
        expect(round.host(REVEAL).wait(600_000).state).toMatchObject({ step: 'revealed', position: 1 });
        // The right item moves to the left.
        expect(round.host(NEXT).state).toMatchObject({ step: 'choosing', position: 2, answers: {} });
    });

    it('lets players change their choice until they log in', () => {
        const round = play().player('a', draft(1, 'higher'), draft(1, 'lower'), login(1, 'lower'));
        expect(stateOf(round)).toMatchObject({ answers: { a: 'lower' }, drafts: {} });
        round.player('a', login(1, 'higher'), draft(1, 'higher'));
        expect(stateOf(round).answers).toEqual({ a: 'lower' });
    });

    it('also counts choices that were not logged in', () => {
        const round = play()
            .player('a', draft(1, 'lower'))
            .player('b', draft(1, 'higher'))
            .player('c', login(1, 'lower'))
            .host(REVEAL);
        expect(stateOf(round)).toMatchObject({ strikes: { b: 1 }, results: [{ solution: 'lower' }] });
    });

    it('ignores choices for another item, or after the value was revealed', () => {
        const round = play({ strikes: 3 }).player('a', login(2, 'higher'), login(1, 'lower'));
        round.host(REVEAL).player('b', login(1, 'lower')).host(NEXT).player('b', login(1, 'lower'));
        expect(stateOf(round)).toMatchObject({ position: 2, answers: {}, drafts: {} });
        expect(stateOf(round).results[0]?.answers).toEqual({ a: 'lower' });
    });

    it('accepts both choices for equal values, but no missing one', () => {
        const round = play({ items: [{ value: 5 }, { value: 5 }, { value: 6 }] })
            .player('a', login(1, 'higher'))
            .player('b', login(1, 'lower'))
            .host(REVEAL);
        expect(stateOf(round).results[0]).toMatchObject({ solution: 'equal', wrong: ['c'] });
    });

    it('compares dates', () => {
        const round = play({
            unitType: 'date',
            items: [{ value: '1979-05-25' }, { value: '1979-11-02' }, { value: '0800-12-25' }],
            strikes: 2,
        });
        round.host(REVEAL, NEXT, REVEAL);
        expect(stateOf(round).results.map(({ solution }) => solution)).toEqual(['higher', 'lower']);
    });
});

describe('strikes', () => {
    it('leave the last one standing, who wins', () => {
        const round = play().player('a', login(1, 'lower')).host(REVEAL);
        expect(stateOf(round).strikes).toEqual({ b: 1, c: 1 });
        expect(round.host(NEXT).state).toMatchObject({ step: 'finished', pointChanges: [{ a: 1 }] });
    });

    it('are not given if everyone would be out', () => {
        const round = play().host(REVEAL);
        expect(stateOf(round)).toMatchObject({ strikes: {}, isSpared: true });
        expect(round.host(NEXT).state).toMatchObject({ step: 'choosing', position: 2, isSpared: false });
    });

    it('are not given to disconnected players without a choice', () => {
        const round = play({ strikes: 2 })
            .player('a', login(1, 'higher'))
            .connect('a', false)
            .connect('b', false)
            .host(REVEAL);
        expect(stateOf(round).results[0]?.wrong).toEqual(['a', 'c']);
    });

    it('can be corrected at any time before the end', () => {
        const round = play({}, ['a', 'b']).player('a', login(1, 'lower')).host(REVEAL);
        expect(strikeOptions(round.state, 'b')).toEqual({ canGet: false, canLose: true });
        round.host({ type: 'takeStrike', playerId: 'b' }, NEXT);
        expect(round.state).toMatchObject({ step: 'choosing', position: 2 });
        round.host({ type: 'strike', playerId: 'b' });
        // The host ends the round, as it is decided now.
        expect(round.step).toBe('choosing');
        expect(round.host(NEXT).state).toMatchObject({ step: 'finished', pointChanges: [{ a: 1 }] });
        expect(strikeOptions(round.state, 'b')).toEqual({ canGet: false, canLose: false });
    });

    it('stop players from choosing as soon as they are out', () => {
        const round = play().player('a', login(1, 'lower')).player('b', login(1, 'lower')).host(REVEAL, NEXT);
        expect(stateOf(round.player('c', login(2, 'higher'))).answers).toEqual({});
    });
});

describe('the end', () => {
    const all = (round: TestRound) => round.host(REVEAL, NEXT, REVEAL, NEXT, REVEAL, NEXT);

    it('comes after the last item, and the setting decides who gets points', () => {
        expect(all(play()).state).toMatchObject({ step: 'finished', position: 3, pointChanges: [] });
        expect(all(play({ nothingLeft: 'everyone', points: 2 })).state.pointChanges).toEqual([
            { a: 2, b: 2, c: 2 },
        ]);
    });

    it('gives nobody points if the host ends the round early', () => {
        const round = play({ nothingLeft: 'everyone' }).host(REVEAL, { type: 'endRound' });
        expect(round.state).toMatchObject({ step: 'finished', pointChanges: [] });
        expect(viewOf(round).results).toHaveLength(1);
    });

    it('can give as much as winning the round', () => {
        const round = { ...ROUND, points: 3 };
        expect(roundLimits(gameOf([round]), 0, 4)).toEqual({ maxGain: 3, maxLoss: 0, rightAnswer: 3 });
    });
});

describe('the timer', () => {
    const start: HostAction = { type: 'startTimer', seconds: 10, autoLogin: true };

    it('logs in all choices at the end, slightly later than players see', () => {
        const round = play().player('a', draft(1, 'lower')).host(start).wait(10_400);
        expect(stateOf(round).isClosed).toBe(false);
        round.player('b', draft(1, 'lower')).wait(100).player('c', login(1, 'lower'));
        expect(stateOf(round)).toMatchObject({
            step: 'choosing',
            isClosed: true,
            drafts: {},
            answers: { a: 'lower', b: 'lower' },
        });
    });

    it('does nothing at the end if answering stays open, and can be stopped', () => {
        const open = play()
            .host({ ...start, autoLogin: false })
            .wait(60_000);
        expect(stateOf(open.player('a', login(1, 'lower'))).answers).toEqual({ a: 'lower' });
        const stopped = play().host(start, { type: 'stopTimer' }).wait(60_000);
        expect(stateOf(stopped)).toMatchObject({ isClosed: false, timer: null });
    });

    it('can start with every item', () => {
        const round = play({ strikes: 3, timer: { start: 'item', seconds: 5, autoLogin: true } });
        expect(round.wait(5500).state).toMatchObject({ isClosed: true });
        round.host(REVEAL);
        expect(stateOf(round).timer).toBeNull();
        round.host(NEXT);
        expect(round.state).toMatchObject({
            isClosed: false,
            timer: { since: round.context.now, seconds: 5 },
        });
    });
});

describe('what players know', () => {
    it('is neither the value nor what others have chosen, before the host reveals it', () => {
        const round = play().player('a', login(1, 'lower')).player('b', draft(1, 'higher'));
        const view = higherLowerViewSchema.parse(viewOf(round, 'b'));
        expect(view).toMatchObject({ answered: ['a'], ownChoice: 'higher', isLoggedIn: false, result: null });
        expect(JSON.stringify(view)).not.toMatch(/lower"|solution/);
        round.host(REVEAL);
        expect(viewOf(round, 'b').result).toMatchObject({ solution: 'lower', wrong: ['b', 'c'] });
    });
});

describe('the log', () => {
    it('tells the host what has happened', () => {
        const round = play().player('a', login(1, 'lower'));
        const before = round.state;
        round.host(REVEAL);
        const events = describeEvents(before, round.state, { from: 'host', action: REVEAL }, round.context);
        expect(events.map(({ code }) => code)).toEqual(['lower', 'mistake', 'out']);
    });
});
