import { describe, expect, it } from 'vitest';
import type { HostAction } from './actions.ts';
import { liarViewSchema, type LiarState } from './liar.ts';
import { roundLimits } from './round.ts';
import type { LiarRound, Round } from './schema.ts';
import { gameOf, TestRound } from './testing.ts';

const CAPITALS: LiarRound = {
    kind: 'liar',
    statement: 'I am a capital city',
    items: [{ text: 'Paris' }, { text: 'Sydney', liar: true }, { text: 'Rome' }],
};
const START: HostAction = { type: 'start' };
const CONTINUE: HostAction = { type: 'continue' };
const REVEAL: HostAction = { type: 'reveal' };
const PAUSE: HostAction = { type: 'pause', isOn: true };
const buzz = (item: number) => ({ type: 'buzz', item }) as const;

const started = (round: Round = CAPITALS, ids?: string[]) => new TestRound(round, ids).host(START).wait(3000);

describe('the course of a round', () => {
    it('shows one item after the other by itself', () => {
        const round = new TestRound(CAPITALS);
        expect(round.wait(60_000).step).toBe('ready');
        round.host(START);
        expect(round.step).toBe('countdown');
        expect(round.wait(2999).step).toBe('countdown');
        expect(round.wait(1).state).toMatchObject({ step: 'item', position: 0 });
        // Ten seconds, and the gap.
        expect(round.wait(10_499).state).toMatchObject({ step: 'item', position: 0 });
        expect(round.wait(1).state).toMatchObject({ step: 'item', position: 1 });
        expect(round.wait(21_000).state).toMatchObject({ step: 'over', position: 2 });
        expect(round.wait(60_000).step).toBe('over');
        round.host({ type: 'finish' });
        expect(round.step).toBe('finished');
        expect(round.view().points).toEqual({});
    });

    it('takes the time of the round, or that of the game', () => {
        const own = started({ ...CAPITALS, seconds: 3 }).wait(3500);
        expect(own.state.position).toBe(1);
        const game = gameOf([CAPITALS], { inheritance: { liar: { seconds: 5 } } });
        const inherited = new TestRound(CAPITALS, ['a', 'b'], { game }).host(START).wait(3000);
        expect((inherited.state as LiarState).until).toBe(inherited.context.now + 5000);
    });
});

describe('a buzz', () => {
    it('stops the time until the host has revealed the item, and the rest of it follows', () => {
        const round = started().wait(4000).player('b', buzz(0));
        expect(round.state).toMatchObject({ step: 'buzzed', until: null, remaining: 6000 });
        expect(round.view()).toMatchObject({ buzzedBy: 'b', isLiar: null });
        round.wait(60_000).host(CONTINUE);
        expect(round.step).toBe('buzzed');
        round.host(REVEAL);
        expect(round.view()).toMatchObject({ step: 'revealed', isLiar: false });
        round.wait(60_000).host(CONTINUE);
        expect(round.state).toMatchObject({ step: 'rest', until: round.context.now + 6000 });
        // The item is already solved.
        expect(round.player('a', buzz(0)).step).toBe('rest');
        expect(round.wait(6499).step).toBe('rest');
        expect(round.wait(1).state).toMatchObject({ step: 'item', position: 1, remaining: null });
        expect(round.view()).toMatchObject({ buzzedBy: null, isLiar: null });
    });

    it('only counts once', () => {
        const round = started().player('b', buzz(0)).player('c', buzz(0)).player('b', buzz(0));
        expect((round.state as LiarState).buzzes).toEqual([{ item: 0, playerId: 'b' }]);
    });

    it('still counts half a second late, but never for the next item', () => {
        const late = started().wait(10_499).player('a', buzz(0));
        expect(late.state).toMatchObject({ step: 'buzzed', remaining: 0 });
        const tooLate = started().wait(10_500).player('a', buzz(0));
        expect(tooLate.state).toMatchObject({ step: 'item', position: 1, buzzes: [] });
    });

    it('is not possible before the start, during the countdown and in a pause', () => {
        const round = new TestRound(CAPITALS).player('a', buzz(0));
        expect(round.step).toBe('ready');
        expect(round.host(START).player('a', buzz(0)).step).toBe('countdown');
        expect(round.host(PAUSE).player('a', buzz(0)).step).toBe('paused');
    });

    it('is possible again at the next item, for everyone', () => {
        const round = started().player('a', buzz(0)).host(REVEAL, CONTINUE).wait(10_500);
        expect(round.player('a', buzz(1)).step).toBe('buzzed');
    });
});

describe('points', () => {
    const played = (item: number, points?: LiarRound['points']) =>
        started({ ...CAPITALS, ...(points && { points }) })
            .wait(item * 10_500)
            .player('b', buzz(item))
            .host(REVEAL).state.pointChanges;

    it('go to whoever has found a liar', () => {
        expect(played(1)).toEqual([{ b: 1 }]);
    });

    it('go to the opponents if the item fits', () => {
        expect(played(0)).toEqual([{ a: 1, c: 1 }]);
    });

    it('can be lost, or stay as they are', () => {
        expect(played(0, { correct: 1, wrongEffect: 'none', wrong: 1 })).toEqual([]);
        // Nobody can have less than nothing.
        expect(played(0, { correct: 1, wrongEffect: 'lose', wrong: 2 })).toEqual([]);
        const game = gameOf([{ ...CAPITALS, points: { correct: 1, wrongEffect: 'lose', wrong: 2 } }]);
        const round = new TestRound(CAPITALS, ['a', 'b'], { game, roundPoints: { a: 5 } });
        round.host(START).wait(3000).player('a', buzz(0)).host(REVEAL);
        expect(round.state.pointChanges).toEqual([{ a: -2 }]);
    });

    it('remain if the host ends the round early, and the list only has what was shown', () => {
        const round = started().wait(10_500).player('b', buzz(1)).host(REVEAL, { type: 'endRound' });
        expect(round.view()).toMatchObject({
            step: 'finished',
            points: { b: 1 },
            results: [
                { item: 0, isLiar: false, buzzedBy: null },
                { item: 1, isLiar: true, buzzedBy: 'b' },
            ],
        });
        expect(new TestRound(CAPITALS).host({ type: 'endRound' }).view().results).toEqual([]);
        // The next item was not shown before the countdown is over.
        const paused = started().host(PAUSE).wait(10_500).host(CONTINUE, { type: 'endRound' });
        expect(paused.view().results).toHaveLength(1);
    });

    it('have limits that depend on the liars', () => {
        const limits = (points: LiarRound['points'], count = 3) =>
            roundLimits(gameOf([{ ...CAPITALS, points }]), 0, count);
        const others = { correct: 3, wrongEffect: 'others', wrong: 2 } as const;
        expect(limits(others)).toEqual({ maxGain: 7, maxLoss: 0, rightAnswer: 3 });
        expect(limits(others, 1)).toEqual({ maxGain: 3, maxLoss: 0, rightAnswer: 3 });
        expect(limits({ ...others, wrongEffect: 'lose' })).toEqual({
            maxGain: 3,
            maxLoss: 4,
            rightAnswer: 3,
        });
        expect(limits({ ...others, wrongEffect: 'none' })).toEqual({
            maxGain: 3,
            maxLoss: 0,
            rightAnswer: 3,
        });
        const truth: LiarRound = { ...CAPITALS, items: [{ text: 'Paris' }, { text: 'Rome' }] };
        expect(roundLimits(gameOf([truth]), 0, 2)).toEqual({ maxGain: 2, maxLoss: 0, rightAnswer: 0 });
    });
});

describe('a pause', () => {
    it('begins after the time of the current item, and ends with the countdown', () => {
        const round = started().wait(1000).host(PAUSE);
        expect(round.state).toMatchObject({ step: 'item', willPause: true });
        expect(round.wait(9500).state).toMatchObject({ step: 'paused', position: 1, willPause: false });
        expect(round.wait(60_000).step).toBe('paused');
        expect(round.host(CONTINUE).step).toBe('countdown');
        expect(round.wait(3000).state).toMatchObject({ step: 'item', position: 1 });
    });

    it('can be taken back before it begins', () => {
        const round = started().host(PAUSE, { type: 'pause', isOn: false }).wait(10_500);
        expect(round.state).toMatchObject({ step: 'item', position: 1 });
    });

    it('begins at once during the countdown, as nothing is shown', () => {
        const round = new TestRound(CAPITALS).host(START, PAUSE);
        expect(round.step).toBe('paused');
        expect(round.wait(60_000).state).toMatchObject({ step: 'paused', position: 0 });
    });

    it('is not needed after the last item', () => {
        expect(started().wait(21_000).host(PAUSE).wait(10_500).state).toMatchObject({
            step: 'over',
            willPause: false,
        });
    });

    it('begins by itself if someone disconnects', () => {
        const round = started().wait(1000).connect('c', false);
        expect(round.state).toMatchObject({ willPause: true });
        round.wait(9500);
        expect(round.step).toBe('paused');
        // The host does not want to wait.
        round.host(CONTINUE).wait(13_500);
        expect(round.state).toMatchObject({ step: 'item', position: 2 });
        // It happens again after a new connection.
        expect(round.connect('c', true).state).toMatchObject({ willPause: false });
        expect(round.connect('c', false).state).toMatchObject({ willPause: true });
    });

    it('waits for the item that someone has buzzed at', () => {
        const round = started().wait(4000).player('a', buzz(0)).connect('a', false);
        expect(round.state).toMatchObject({ step: 'buzzed', willPause: true });
        expect(round.host(REVEAL, CONTINUE).wait(6500).step).toBe('paused');
    });
});

describe('what players know', () => {
    it('is neither how many items there are, nor which ones were missed', () => {
        const round = started().wait(10_500);
        const view = round.view();
        expect(liarViewSchema.parse(view)).toEqual(view);
        expect(view).toMatchObject({ position: 1, isLiar: null, results: null, points: null });
        // Having played everything only shows that nothing else follows.
        expect(round.wait(21_000).view()).toMatchObject({ step: 'over', isLiar: null, results: null });
        expect(Object.keys(view).toSorted()).toEqual(
            [
                'kind',
                'step',
                'position',
                'until',
                'remaining',
                'buzzedBy',
                'isLiar',
                'gained',
                'results',
                'points',
            ].toSorted(),
        );
    });
});
