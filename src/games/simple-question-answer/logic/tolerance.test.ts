import { describe, expect, it } from 'vitest';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import { changeAnswerType, createGame, DEFAULT_ANSWER_TYPES, findProblems } from './editing.ts';
import { logic } from './index.ts';
import { limitsOf } from './judging.ts';
import { totalPoints, type HostAction, type PlayerAction, type RoundState } from './round.ts';
import { gameSchema, type Game, type Round, type ToleranceType } from './schema.ts';

type Event = GameEvent<PlayerAction, HostAction>;

const host = (action: HostAction): Event => ({ from: 'host', action });
const buzz = (playerId: string, opening: number): Event => ({
    from: 'player',
    playerId,
    action: { type: 'buzz', opening },
});
const guess = (value: number) => host({ type: 'guess', value });
const start = host({ type: 'startSteps' });
const next = host({ type: 'nextStep' });
const system: Event = { from: 'system' };

function contextFor(
    changes: Partial<ToleranceType> = {},
    game: Partial<Game> = {},
    answer: Round['answer'] = 1971,
): RoundContext<Game> {
    const round: Round = {
        question: [{ type: 'text', value: 'When?' }],
        answerType: { ...DEFAULT_ANSWER_TYPES.tolerance, steps: [0, 1, 3], ...changes },
        answer,
    };
    return {
        game: { ...createGame('Game'), rounds: [round], ...game },
        roundIndex: 0,
        players: ['a', 'b', 'c'].map((id) => ({ id, connected: true })),
        now: 0,
        roundPoints: {},
        moduleState: null,
    };
}

/** Every event happens at a time in milliseconds. */
function play(context: RoundContext<Game>, ...events: [now: number, event: Event][]): RoundState {
    return events.reduce(
        (state, [now, event]) => logic.reduce(state, event, { ...context, now }),
        logic.startRound(context),
    );
}

const indexOf = ({ steps }: RoundState) => steps?.index;

describe('growing tolerance', () => {
    it('waits for the host, but everyone can buzz before', () => {
        const context = contextFor();
        expect(logic.nextEventAt?.(play(context))).toBeNull();
        expect(play(context, [0, buzz('a', 1)]).step).toBe('buzzed');
        const started = play(context, [1000, start]);
        expect(logic.nextEventAt?.(started)).toBe(6000);
        expect(indexOf(play(context, [1000, start], [5999, system]))).toBe(0);
        expect(indexOf(play(context, [1000, start], [6000, system]))).toBe(1);
    });

    it('can start with the round, and stops at the last step', () => {
        const context = contextFor({ start: 'round', stepSeconds: 2 });
        const last = play(context, [2000, system], [4000, system]);
        expect(indexOf(last)).toBe(2);
        expect(logic.nextEventAt?.(last)).toBeNull();
        expect(logic.reduce(last, next, { ...context, now: 5000 })).toBe(last);
    });

    it('inherits the time of a step, unless it has its own', () => {
        const seconds = (stepSeconds: number | null) => ({ inheritance: { tolerance: { stepSeconds } } });
        const stepsOf = (context: RoundContext<Game>) => play(context).steps;
        expect(stepsOf(contextFor())).toMatchObject({ isAuto: true, seconds: 5 });
        expect(stepsOf(contextFor({}, seconds(8)))).toMatchObject({ isAuto: true, seconds: 8 });
        expect(stepsOf(contextFor({ stepSeconds: 3 }, seconds(8)))).toMatchObject({ seconds: 3 });
        // Null is a value of its own, and not missing.
        expect(stepsOf(contextFor({}, seconds(null)))).toMatchObject({ isAuto: false, seconds: 5 });
        expect(stepsOf(contextFor({ stepSeconds: null }, seconds(8)))).toMatchObject({ isAuto: false });
    });

    it('can be switched to the host and back', () => {
        const auto = (isAuto: boolean) => host({ type: 'setAutoSteps', isAuto });
        const context = contextFor();
        const byHost = play(context, [0, start], [1000, auto(false)]);
        expect(logic.nextEventAt?.(byHost)).toBeNull();
        const back = play(context, [0, start], [1000, auto(false)], [2000, next], [3000, auto(true)]);
        expect(indexOf(back)).toBe(1);
        expect(logic.nextEventAt?.(back)).toBe(8000);
        // While someone is answering, switching must not start the time.
        const buzzed = play(context, [0, start], [1, auto(false)], [2, buzz('a', 1)], [3, auto(true)]);
        expect(buzzed.steps).toMatchObject({ isAuto: true, since: null });
    });

    it('stops with a buzz, and then starts the current step from the beginning', () => {
        const context = contextFor();
        const buzzed = play(context, [0, start], [4000, buzz('a', 1)]);
        expect(logic.nextEventAt?.(buzzed)).toBeNull();
        expect(logic.reduce(buzzed, next, context)).toBe(buzzed);
        const open = logic.reduce(buzzed, guess(1900), { ...context, now: 9000 });
        expect(indexOf(open)).toBe(0);
        expect(logic.nextEventAt?.(open)).toBe(14_000);
    });

    it('accepts a buzz that was on its way while the next step came', () => {
        const state = play(
            contextFor(),
            [0, start],
            [5000, system],
            [5010, buzz('a', 1)],
            [6000, guess(1972)],
        );
        expect(state).toMatchObject({ step: 'finished', correct: ['a'] });
        expect(state.steps?.since).toBeNull();
    });
});

describe('guesses', () => {
    it('count up to the border, and then finish the round', () => {
        const at = (value: number) =>
            play(contextFor(), [0, next], [0, next], [0, buzz('a', 1)], [0, guess(value)]);
        expect([1967, 1968, 1974, 1975].map((value) => at(value).step)).toEqual([
            'answering',
            'finished',
            'finished',
            'answering',
        ]);
        expect(totalPoints(at(1968))).toEqual({ a: 1 });
        // By default, a mistake helps everyone else.
        expect(totalPoints(at(1967))).toEqual({ b: 1, c: 1 });
    });

    it('are only visible for players together with the solution', () => {
        const context = contextFor();
        const state = play(context, [0, buzz('a', 1)], [0, guess(1950)]);
        const view = logic.viewFor(state, 'b', context);
        expect(view).toMatchObject({ guesses: [], solution: null });
        expect(logic.playerViewSchema.parse(JSON.parse(JSON.stringify(view)))).toEqual(view);
        const over = logic.reduce(state, host({ type: 'endRound' }), context);
        expect(logic.viewFor(over, 'b', context).guesses).toEqual([{ playerId: 'a', value: 1950 }]);
    });

    it('are judged by the app, except for those without a number', () => {
        const context = contextFor();
        const buzzed = play(context, [0, buzz('a', 1)]);
        expect(logic.reduce(buzzed, host({ type: 'judgeBuzz', correct: true }), context)).toBe(buzzed);
        expect(logic.reduce(buzzed, guess(1970.5), context)).toBe(buzzed);
        const wrong = logic.reduce(buzzed, host({ type: 'judgeBuzz', correct: false }), context);
        expect(wrong).toMatchObject({ step: 'answering', guesses: [], banned: ['a'] });
        expect(play(context, [0, guess(1971)]).guesses).toEqual([]);
    });
});

describe('buzzing again', () => {
    const wrong: [number, Event][] = [
        [0, buzz('a', 1)],
        [0, guess(1900)],
    ];

    it('depends on the setting', () => {
        const after = (buzzAgain: ToleranceType['buzzAgain']) => play(contextFor({ buzzAgain }), ...wrong);
        expect(after('now')).toMatchObject({ step: 'answering', banned: [], waiting: [] });
        expect(after('never')).toMatchObject({ step: 'answering', banned: ['a'], waiting: [] });
        expect(after('nextStep')).toMatchObject({ step: 'answering', banned: ['a'], waiting: ['a'] });
        expect(after('endRound')).toMatchObject({ step: 'finished', correct: [] });
    });

    it('is possible after the next step, unless there is none', () => {
        const context = contextFor({ buzzAgain: 'nextStep' });
        const later = play(context, ...wrong, [0, next]);
        expect(later).toMatchObject({ banned: [], waiting: [], wrongBuzzes: [] });
        const last = play(context, [0, next], [0, next], ...wrong);
        expect(last).toMatchObject({ banned: ['a'], waiting: [] });
    });

    it('is up to the host in the end', () => {
        const context = contextFor({ buzzAgain: 'nextStep' });
        const ban = (banned: boolean): [number, Event] => [
            0,
            host({ type: 'setBanned', playerId: 'a', banned }),
        ];
        expect(play(context, ...wrong, ban(false))).toMatchObject({ banned: [], waiting: [] });
        // A ban of the host does not end with the next step.
        expect(play(context, ...wrong, ban(false), ban(true), [0, next]).banned).toEqual(['a']);
        expect(play(context, [0, buzz('a', 1)], ban(true), [0, guess(1900)], [0, next]).banned).toEqual([
            'a',
        ]);
    });
});

describe('limits of the points', () => {
    const limits = (buzzAgain: ToleranceType['buzzAgain'], wrongEffect: 'lose' | 'others') => {
        const { game } = contextFor({ buzzAgain, points: { correct: 2, wrongEffect, wrong: 1 } });
        return limitsOf(game, game.rounds[0]!, 4);
    };

    it('consider how often someone can be wrong', () => {
        expect(limits('never', 'others').maxGain).toBe(5);
        expect(limits('endRound', 'others').maxGain).toBe(3 - 1);
        // Once in each of the three steps.
        expect(limits('nextStep', 'others').maxGain).toBe(2 + 3 * 3);
        expect(limits('now', 'others').maxGain).toBe(Infinity);
        expect(limits('nextStep', 'lose')).toEqual({ maxGain: 2, maxLoss: 3, rightAnswer: 2 });
    });
});

describe('creating', () => {
    const isValid = (changes: object) => {
        const { game } = contextFor(changes);
        return gameSchema.safeParse(game).success;
    };

    it('needs growing steps and a fitting unit', () => {
        expect(isValid({})).toBe(true);
        expect(isValid({ steps: [] })).toBe(false);
        expect(isValid({ steps: [0, 2, 2] })).toBe(false);
        expect(isValid({ steps: Array.from({ length: 21 }, (_, index) => index) })).toBe(false);
        expect(isValid({ unitType: 'date' })).toBe(false);
        expect(isValid({ unitType: 'length', unit: 'kilogram' })).toBe(false);
        expect(isValid({ stepSeconds: null })).toBe(true);
        expect(isValid({ stepSeconds: 61 })).toBe(false);
    });

    it('finds what is wrong', () => {
        const codes = (changes: Partial<ToleranceType>, answer?: Round['answer']) =>
            findProblems(contextFor(changes, {}, answer).game).map(({ code }) => code);
        expect(codes({})).toEqual([]);
        expect(codes({}, 1971.5)).toEqual(['tooManyDecimals']);
        expect(codes({ unitType: 'custom' }, 1.5)).toEqual(['unitMissing']);
    });

    it('keeps the number of an estimation', () => {
        const estimation = { answerType: DEFAULT_ANSWER_TYPES.estimation, answer: 828 };
        expect(changeAnswerType(estimation, DEFAULT_ANSWER_TYPES.tolerance).answer).toBe(828);
    });
});
