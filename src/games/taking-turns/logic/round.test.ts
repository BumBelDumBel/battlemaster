import { describe, expect, it } from 'vitest';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import { describeEvents } from './log.ts';
import {
    nextEventAt,
    playerViewSchema,
    reduce,
    startRound,
    viewFor,
    winnersOf,
    type HostAction,
    type PlayerAction,
    type RoundState,
} from './round.ts';
import { gameSchema, type Game, type Round } from './schema.ts';

const LIST: Round = {
    kind: 'list',
    question: 'The highest mountains',
    numbered: true,
    entries: [{ text: 'Mount Everest | Sagarmatha' }, { text: 'K2' }, { text: 'Lhotse' }],
};

function contextOf(round: Round, ids = ['a', 'b', 'c'], roundIndex = 0): RoundContext<Game> {
    const game: Game = {
        name: 'Test',
        winCondition: { type: 'playAll' },
        tiebreakerCount: 0,
        defaults: { kind: 'list' },
        rounds: Array.from({ length: roundIndex + 1 }, () => round),
    };
    return {
        game: gameSchema.parse(game),
        roundIndex,
        players: ids.map((id) => ({ id, connected: true })),
        now: 1000,
        roundPoints: {},
        moduleState: null,
    };
}

const host = (action: HostAction): GameEvent<PlayerAction, HostAction> => ({ from: 'host', action });
const accept = (item: number): HostAction => ({ type: 'accept', move: { item, place: item } });
const strike = (playerId: string): HostAction => ({ type: 'strike', playerId });

const play = (context: RoundContext<Game>, ...actions: HostAction[]): RoundState =>
    actions.reduce((state, action) => reduce(state, host(action), context), startRound(context));

describe('turns', () => {
    it('start with someone else in every round', () => {
        const turns = [0, 1, 2, 3].map((index) => startRound(contextOf(LIST, undefined, index)).turn);
        expect(turns).toEqual(['a', 'b', 'c', 'a']);
    });

    it('follow the order of the players, and skip who is out', () => {
        const context = contextOf(LIST);
        const state = play(context, accept(0), strike('b'), accept(1));
        expect(state.turn).toBe('a');
    });

    it('can be given to someone else, and go on from there', () => {
        const context = contextOf(LIST);
        const state = play(context, { type: 'setTurn', playerId: 'c' });
        expect(state.turn).toBe('c');
        expect(reduce(state, host(accept(0)), context).turn).toBe('a');
    });

    it('cannot be given to someone who is out', () => {
        const context = contextOf(LIST);
        const state = play(context, strike('a'));
        expect(reduce(state, host({ type: 'setTurn', playerId: 'a' }), context)).toBe(state);
    });
});

describe('strikes', () => {
    it('pass the turn on, and only end the round if one player is left', () => {
        const context = contextOf({ ...LIST, strikes: 2 });
        const state = play(context, strike('a'), strike('b'), strike('c'), strike('a'));
        expect(state).toMatchObject({ step: 'turn', turn: 'b', strikes: { a: 2, b: 1, c: 1 } });
        const decided = reduce(state, host(strike('b')), context);
        expect(decided.step).toBe('decided');
        expect(winnersOf(decided, context)).toEqual(['c']);
        expect(decided.pointChanges).toEqual([]);
    });

    it('do not change the turn if they are for someone else', () => {
        const state = play(contextOf(LIST), strike('b'));
        expect(state).toMatchObject({ step: 'turn', turn: 'a', strikes: { b: 1 } });
    });

    it('bring back the turn if the last one is taken back', () => {
        const context = contextOf(LIST);
        const state = play(context, strike('a'), { type: 'takeStrike', playerId: 'a' });
        expect(state).toMatchObject({ turn: 'a', strikes: { a: 0 }, lastStrike: null });
    });

    it('do not change the turn if an older one is taken back', () => {
        const state = play(contextOf(LIST), strike('a'), accept(0), { type: 'takeStrike', playerId: 'a' });
        expect(state).toMatchObject({ turn: 'c', strikes: { a: 0 } });
    });

    it('reopen a decided round if they are taken back, and hide what was shown', () => {
        const context = contextOf(LIST);
        const state = play(context, strike('a'), strike('b'), { type: 'show', item: 2 });
        expect(state).toMatchObject({ step: 'decided', revealed: [{ item: 2, place: 2 }] });
        const back = reduce(state, host({ type: 'takeStrike', playerId: 'b' }), context);
        expect(back).toMatchObject({ step: 'turn', turn: 'b', revealed: [] });
        // The one whose turn it was is still out.
        const other = reduce(state, host({ type: 'takeStrike', playerId: 'a' }), context);
        expect(other).toMatchObject({ step: 'turn', turn: 'c' });
    });
});

describe('the end of a round', () => {
    const everything = [accept(0), accept(1), accept(2)];

    it.each([
        ['nobody', []],
        ['everyone', ['a', 'b']],
        ['fewestStrikes', ['b']],
    ] as const)('gives points to %s if nothing is left', (nothingLeft, winners) => {
        const context = contextOf({ ...LIST, strikes: 2, nothingLeft, points: 3 }, ['a', 'b']);
        const state = play(context, strike('a'), ...everything);
        expect(state.step).toBe('decided');
        const finished = reduce(state, host({ type: 'finish' }), context);
        expect(finished.step).toBe('finished');
        expect(finished.pointChanges).toEqual(
            winners.length === 0 ? [] : [Object.fromEntries(winners.map((id) => [id, 3]))],
        );
    });

    it('shows what nobody has found, and keeps it apart', () => {
        const context = contextOf(LIST);
        const state = play(context, accept(1), strike('b'), strike('c'), { type: 'finish' });
        expect(state.solved).toEqual([{ item: 1, place: 1 }]);
        expect(state.revealed.map(({ item }) => item)).toEqual([0, 2]);
        expect(state.pointChanges).toEqual([{ a: 1 }]);
    });

    it('gives no points if the host ends the round early', () => {
        const state = play(contextOf(LIST), strike('a'), { type: 'endRound' });
        expect(state).toMatchObject({ step: 'finished', pointChanges: [] });
    });

    it('is different for somebody who plays alone', () => {
        const context = contextOf({ ...LIST, nothingLeft: 'nobody' }, ['a']);
        const out = play(context, accept(0), strike('a'));
        expect(out.step).toBe('decided');
        expect(winnersOf(out, context)).toEqual([]);
        const done = play(context, ...everything);
        expect(done.step).toBe('decided');
        expect(winnersOf(done, context)).toEqual(['a']);
    });
});

describe('the timer', () => {
    it('does nothing when it runs out, and disappears with the turn', () => {
        const context = contextOf(LIST);
        const state = play(context, { type: 'startTimer', seconds: 5 });
        expect(nextEventAt(state)).toBe(6000);
        const over = reduce(state, { from: 'system' }, { ...context, now: 6000 });
        expect(over).toEqual({ ...state, timeUpAt: 6000 });
        expect(nextEventAt(over)).toBeNull();
        expect(reduce(over, host(strike('a')), context).timer).toBeNull();
    });
});

describe('a list', () => {
    it('does not take an entry twice', () => {
        const context = contextOf(LIST);
        const state = play(context, accept(0));
        expect(reduce(state, host(accept(0)), context)).toBe(state);
        expect(reduce(state, host(accept(9)), context)).toBe(state);
    });
});

describe('what players get', () => {
    it('fits the schema, and contains nothing that is only for the host', () => {
        const context = contextOf(LIST);
        const view = viewFor(play(context, accept(0), strike('b')));
        expect(playerViewSchema.parse(view)).toEqual(view);
        expect(view.points).toBeNull();
        expect(view).not.toHaveProperty('lastStrike');
    });
});

describe('the log', () => {
    const codesOf = (context: RoundContext<Game>, before: RoundState, action: HostAction) =>
        describeEvents(before, reduce(before, host(action), context), host(action), context).map(
            ({ code, playerIds, values }) => [code, ...(playerIds ?? []), ...Object.values(values ?? {})],
        );

    it('tells what has happened', () => {
        const context = contextOf(LIST);
        const start = startRound(context);
        expect(codesOf(context, start, accept(0))).toEqual([
            ['right', 'a', 'Mount Everest'],
            ['turn', 'b'],
        ]);
        const state = play(context, strike('a'));
        expect(codesOf(context, state, strike('b'))).toEqual([
            ['strikeGiven', 'b'],
            ['out', 'b'],
            ['decided'],
        ]);
        const decided = play(context, strike('a'), strike('b'));
        expect(codesOf(context, decided, { type: 'finish' })).toEqual([['pointsWon', 'c', 1, 1]]);
        expect(codesOf(context, decided, { type: 'takeStrike', playerId: 'b' })).toEqual([
            ['strikeTaken', 'b'],
            ['backIn', 'b'],
            ['reopened'],
            ['turn', 'b'],
        ]);
    });
});
