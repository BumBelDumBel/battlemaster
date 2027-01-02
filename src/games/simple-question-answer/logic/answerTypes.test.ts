import { describe, expect, it } from 'vitest';
import type { Target } from '@/domain/geo/targets.ts';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import {
    changeAnswerType,
    createGame,
    createRound,
    createRoundFromMedia,
    DEFAULT_ANSWER_TYPES,
    findProblems,
} from './editing.ts';
import { logic } from './index.ts';
import { limitsOf } from './judging.ts';
import {
    revealedSolution,
    totalPoints,
    type GivenAnswer,
    type HostAction,
    type PlayerAction,
    type RoundState,
} from './round.ts';
import {
    gameSchema,
    type AnswerType,
    type Game,
    type MapType,
    type MultipleChoiceType,
    type Round,
} from './schema.ts';
import type { DistancePoints } from './settings.ts';

type Event = GameEvent<PlayerAction, HostAction>;
type Context = RoundContext<Game>;

function contextFor(answerType: AnswerType, answer?: Round['answer'], changes: Partial<Game> = {}): Context {
    const round: Round = {
        question: [{ type: 'text', value: 'Question?' }],
        answerType,
        ...(answer !== undefined && { answer }),
    };
    return {
        game: { ...createGame('Game'), rounds: [round], ...changes },
        roundIndex: 0,
        players: ['a', 'b', 'c', 'd'].map((id) => ({ id, connected: true })),
        now: 1000,
        roundPoints: {},
        moduleState: null,
    };
}

const host = (action: HostAction): Event => ({ from: 'host', action });
const give = (playerId: string, answer: GivenAnswer): Event => ({
    from: 'player',
    playerId,
    action: { type: 'answer', answer },
});
const buzz = (playerId: string, opening: number): Event => ({
    from: 'player',
    playerId,
    action: { type: 'buzz', opening },
});
const judge = (correct: boolean, answerIndex?: number) =>
    host({ type: 'judgeBuzz', correct, ...(answerIndex !== undefined && { answerIndex }) });
const solve = [host({ type: 'closeAnswering' }), host({ type: 'showSolution' })];

function play(context: Context, ...events: Event[]): RoundState {
    return events.reduce((state, event) => logic.reduce(state, event, context), logic.startRound(context));
}

describe('multiple choice', () => {
    const options = [true, false, true, false].map((correct, index) => ({ text: `Text ${index}`, correct }));
    const type = (changes: Partial<MultipleChoiceType>): AnswerType => ({
        type: 'multipleChoice',
        options,
        pick: 'one',
        ...changes,
    });
    const winners = (answerType: AnswerType, given: Record<string, number[]>) => {
        const events = Object.entries(given).map(([id, choices]) => give(id, { choices }));
        const state = play(contextFor(answerType), ...events, ...solve);
        expect(state.step).toBe('finished');
        return Object.keys(totalPoints(state));
    };

    it('can have several correct answers, even if only one is chosen', () => {
        expect(winners(type({}), { a: [0], b: [1], c: [2] })).toEqual(['a', 'c']);
    });

    it('needs an exact number of correct ones', () => {
        const exactly = type({ pick: 'exactly', pickCount: 2 });
        expect(winners(exactly, { a: [0, 2], b: [0, 1], c: [0] })).toEqual(['a']);
        expect(Object.keys(play(contextFor(exactly), give('c', { choices: [0] })).answers)).toEqual([]);
    });

    it('needs all correct ones and nothing else, if any number can be chosen', () => {
        expect(winners(type({ pick: 'any' }), { a: [0, 2], b: [0], c: [0, 1, 2] })).toEqual(['a']);
    });

    it('refuses choices that do not exist or occur twice', () => {
        const any = contextFor(type({ pick: 'any' }));
        for (const choices of [[], [4], [0, 0]]) {
            expect(play(any, give('a', { choices })).answers).toEqual({});
        }
    });
});

describe('yes or no', () => {
    it('is judged by the app', () => {
        const context = contextFor({ type: 'yesNo', points: { correct: 3 } }, 'no');
        const state = play(context, give('a', { text: 'yes' }), give('b', { text: 'no' }), ...solve);
        expect(state.step).toBe('finished');
        expect(totalPoints(state)).toEqual({ b: 3 });
        expect(play(context, give('a', { text: 'maybe' })).answers).toEqual({});
    });
});

describe('color and date', () => {
    const ranked: DistancePoints = { strategy: 'ranked', closest: 1, bonus: 5 };

    it('gives points to the closest color', () => {
        const context = contextFor({ type: 'color' }, '#102030');
        const colors = [give('a', { text: '#102031' }), give('b', { text: '#FFFFFF' })];
        expect(totalPoints(play(context, ...colors, ...solve))).toEqual({ a: 1 });
        expect(play(context, give('a', { text: 'blue' })).answers).toEqual({});
    });

    it('ranks players, who share a place if they are equally close', () => {
        const context = contextFor({ type: 'estimation', unitType: 'date', points: ranked }, '2000-01-10');
        const state = play(
            context,
            give('a', { text: '2000-01-09' }),
            give('b', { text: '2000-01-11' }),
            give('c', { text: '1999-12-31' }),
            ...solve,
        );
        expect(state.step).toBe('finished');
        expect(totalPoints(state)).toEqual({ a: 3, b: 3, c: 1 });
        const exact = play(context, give('a', { text: '2000-01-10' }), ...solve);
        expect(totalPoints(exact)).toEqual({ a: 8 });
        expect(play(context, give('a', { text: '2000-02-30' }), give('b', { value: 5 })).answers).toEqual({});
    });

    it('gives the bonus only to exact answers that are confirmed by the host', () => {
        const points: DistancePoints = { strategy: 'closest', closest: 2, bonus: 4 };
        const type = { type: 'estimation', unitType: 'length', unit: 'meter', points } as const;
        const context = contextFor(type, 1.1);
        const state = play(
            context,
            give('a', { value: 110, unit: 'centimeter' }),
            give('b', { value: 1.1, unit: 'meter' }),
            ...solve,
            host({ type: 'mark', playerId: 'b', correct: false }),
            host({ type: 'mark', playerId: 'c', correct: true }),
            host({ type: 'confirm' }),
        );
        expect(totalPoints(state)).toEqual({ a: 6, c: 2 });
    });
});

describe('map', () => {
    const type = (changes: Partial<MapType> = {}): MapType => ({ ...DEFAULT_ANSWER_TYPES.map, ...changes });
    const petra: Target = { type: 'point', lat: 30.3285, lng: 35.4444 };
    const nearPetra: Target = { ...petra, radius: 50 };
    const square: Target = {
        type: 'area',
        polygons: [
            [
                [
                    [0, 0],
                    [10, 0],
                    [10, 10],
                    [0, 10],
                    [0, 0],
                ],
            ],
        ],
    };
    const pin = (lat: number, lng: number) => ({ lat, lng });
    const points = (strategy: DistancePoints['strategy']): DistancePoints => ({
        strategy,
        closest: 2,
        bonus: 3,
    });

    it('gives points to everyone who hits, without the host', () => {
        const context = contextFor(type({ points: points('closest') }), square);
        const state = play(
            context,
            give('a', pin(5, 5)),
            give('b', pin(1, 9)),
            give('c', pin(11, 5)),
            ...solve,
        );
        expect(state.step).toBe('finished');
        expect(totalPoints(state)).toEqual({ a: 5, b: 5 });
    });

    it('gives points to the closest player if nobody hits', () => {
        const context = contextFor(type({ points: points('closest') }), nearPetra);
        const state = play(context, give('a', pin(35, 35)), give('b', pin(33, 35)), ...solve);
        expect(state.step).toBe('finished');
        expect(totalPoints(state)).toEqual({ b: 2 });
    });

    it('asks the host if nobody hits and several are equally close, or if nobody has answered', () => {
        const tied = [give('a', pin(-1, 5)), give('b', pin(-1, 6))];
        expect(play(contextFor(type(), square), ...tied, ...solve)).toMatchObject({
            step: 'solution',
            correct: ['a', 'b'],
        });
        expect(play(contextFor(type(), square), ...solve).step).toBe('solution');
    });

    it('ranks by distance, and hits share the first place', () => {
        const context = contextFor(type({ points: points('ranked') }), square);
        const events = [
            give('a', pin(5, 5)),
            give('b', pin(6, 6)),
            give('c', pin(12, 5)),
            give('d', pin(20, 5)),
        ];
        expect(totalPoints(play(context, ...events, ...solve))).toEqual({ a: 6, b: 6, c: 1 });
    });

    it('uses the distance on the globe and not the one on the flat map', () => {
        const target: Target = { type: 'point', lat: 70, lng: 0 };
        // 20 degrees to the east look further away than 12 to the south, but are not.
        const state = play(
            contextFor(type(), target),
            give('a', pin(70, 20)),
            give('b', pin(58, 0)),
            ...solve,
        );
        expect(state.correct).toEqual(['a']);
    });

    it('only accepts pins in the section', () => {
        const europe = contextFor(type({ section: { type: 'preset', name: 'europe' } }), square);
        const state = play(europe, give('a', pin(50, 10)), give('b', pin(0, 10)), give('c', { text: 'x' }));
        expect(Object.keys(state.answers)).toEqual(['a']);
    });

    it('does not send the solution, as an outline can be very large', () => {
        const context = contextFor(type(), square);
        const state = play(context, give('a', pin(5, 5)), ...solve);
        const view = logic.viewFor(state, 'a', context);
        expect(view.solution).toBe('');
        expect(logic.playerViewSchema.safeParse(view).success).toBe(true);
        const [round] = context.game.rounds;
        expect(round && revealedSolution(round, view)).toEqual(square);
        const early = logic.viewFor(logic.startRound(context), 'a', context);
        expect(round && revealedSolution(round, early)).toBeNull();
    });

    it('checks the solution in the Creator', () => {
        const codes = (changes: Partial<MapType>, answer?: Target) =>
            findProblems(contextFor(type(changes), answer).game).map(({ code }) => code);
        const germany = { type: 'bounds', west: 5, south: 47, east: 16, north: 55.5 } as const;
        expect(codes({})).toEqual(['answerMissing']);
        expect(codes({}, petra)).toEqual([]);
        expect(codes({ section: germany }, petra)).toEqual(['targetOutside']);
        expect(codes({ canMove: false }, petra)).toEqual(['targetTooSmall']);
        expect(codes({ canMove: false }, square)).toEqual([]);
        // Too small in the closest view, which is the only one if the map cannot be moved.
        const circle = (radius: number): Target => ({ type: 'point', lat: 0, lng: 20, radius });
        expect(codes({}, circle(2))).toEqual(['areaTooSmall']);
        expect(codes({}, circle(4))).toEqual([]);
        expect(codes({ canMove: false }, circle(100))).toEqual(['areaTooSmall']);
        expect(codes({ canMove: false, section: { type: 'countries', codes: ['GAB'] } }, circle(4))).toEqual(
            [],
        );
        expect(codes({ canMove: false, section: germany }, { type: 'point', lat: 50, lng: 9 })).toEqual([]);
        expect(codes({ points: points('closest') }, petra)).toEqual(['bonusWithoutRadius']);
        expect(codes({ points: points('closest') }, nearPetra)).toEqual([]);
    });

    it('is saved with its settings, and does not keep places for other answer types', () => {
        const { game } = contextFor(type({ section: { type: 'countries', codes: ['JOR'] } }), nearPetra);
        expect(gameSchema.parse(JSON.parse(JSON.stringify(game)))).toEqual(game);
        const answering = { answerType: type(), answer: petra };
        expect(changeAnswerType(answering, { type: 'input' })).toEqual({ answerType: { type: 'input' } });
        expect(changeAnswerType({ answerType: { type: 'input' }, answer: 'Petra' }, type())).toEqual({
            answerType: type(),
        });
    });
});

describe('restrictions of estimations', () => {
    const accepts = (changes: object, answer: GivenAnswer) => {
        const type = { type: 'estimation', unitType: 'length', unit: 'meter', ...changes } as AnswerType;
        return 'a' in play(contextFor(type, 5), give('a', answer)).answers;
    };

    it('only allow the chosen units', () => {
        const mile = { value: 1, unit: 'mile' };
        expect(accepts({}, mile)).toBe(true);
        expect(accepts({ allowedUnits: 'answerUnit' }, mile)).toBe(false);
        expect(accepts({ allowedUnits: 'imperial' }, mile)).toBe(true);
        expect(accepts({ allowedUnits: 'metric' }, mile)).toBe(false);
        expect(accepts({ allowedUnits: ['mile'] }, mile)).toBe(true);
    });

    it('limit the decimals', () => {
        expect(accepts({ maxDecimals: 0 }, { value: 1.5, unit: 'meter' })).toBe(false);
        expect(accepts({ maxDecimals: 1 }, { value: 1.5, unit: 'meter' })).toBe(true);
    });
});

describe('points of a buzzer', () => {
    const buzzer = (wrongEffect: 'lose' | 'others', wrong: number): AnswerType => ({
        type: 'buzzer',
        openAgain: true,
        bannedAfterWrong: true,
        points: { correct: 2, wrongEffect, wrong },
    });

    it('change right away', () => {
        const context = { ...contextFor(buzzer('lose', 1)), roundPoints: { a: 1 } };
        const state = play(context, buzz('a', 1), judge(false));
        expect(state).toMatchObject({ step: 'answering', pointChanges: [{ a: -1 }] });
        const others = play(
            contextFor(buzzer('others', 1)),
            buzz('a', 1),
            judge(false),
            buzz('b', 2),
            judge(true),
        );
        expect(others.pointChanges).toEqual([{ b: 1, c: 1, d: 1 }, { b: 2 }]);
    });

    it('have limits that depend on the settings', () => {
        const limits = (type: AnswerType) => {
            const { game } = contextFor(type);
            return limitsOf(game, game.rounds[0]!, 4);
        };
        expect(limits(buzzer('lose', 3))).toEqual({ maxGain: 2, maxLoss: 3, rightAnswer: 2 });
        expect(limits(buzzer('others', 1))).toEqual({ maxGain: 5, maxLoss: 0, rightAnswer: 2 });
        const again = { ...buzzer('others', 1), bannedAfterWrong: false } as AnswerType;
        expect(limits(again).maxGain).toBe(Infinity);
        expect(limits({ ...buzzer('others', 0), bannedAfterWrong: false } as AnswerType).maxGain).toBe(2);
        expect(limits({ type: 'multibuzzer' })).toEqual({ maxGain: Infinity, maxLoss: 0, rightAnswer: 1 });
        const points = { strategy: 'ranked', closest: 1, bonus: 2 } as const;
        expect(limits({ type: 'color', points }).maxGain).toBe(5);
    });
});

describe('multibuzzer', () => {
    const context = contextFor({ type: 'multibuzzer' }, ['Washington', 'Tyler', 'Fillmore']);

    it('goes on until the host closes it', () => {
        const state = play(
            context,
            buzz('a', 1),
            judge(true, 1),
            buzz('a', 2),
            judge(true),
            buzz('b', 3),
            judge(false),
        );
        expect(state).toMatchObject({
            step: 'answering',
            ticked: [1],
            opening: 4,
            wrongBuzzes: ['b'],
            banned: [],
        });
        expect(state.pointChanges).toEqual([{ a: 1 }, { a: 1 }]);
        const closed = logic.reduce(state, host({ type: 'endRound' }), context);
        expect(logic.isFinished(closed)).toBe(true);
        expect(totalPoints(closed)).toEqual({ a: 2 });
        expect(logic.viewFor(closed, 'b', context).solution).toEqual(['Washington', 'Tyler', 'Fillmore']);
    });

    it('can tick off answers without any points, and everything at once', () => {
        const tick = (answerIndex: number, ticked = true) => host({ type: 'tick', answerIndex, ticked });
        const state = play(context, tick(0), tick(1), tick(2), tick(9), tick(1, false));
        expect(state).toMatchObject({ step: 'answering', ticked: [0, 2], pointChanges: [] });
        const view = logic.viewFor(state, 'a', context);
        expect(view).toMatchObject({ ticked: [0, 2], solution: null });
        expect(JSON.stringify(view)).not.toContain('Tyler');
    });
});

describe('timer', () => {
    const typed = (start: 'manual' | 'first' | 'last', autoLogin = true): AnswerType => ({
        type: 'input',
        timer: { start, seconds: 15, autoLogin },
    });
    const text = (id: string) => give(id, { text: id });
    const at = (context: Context, now: number): Context => ({ ...context, now });
    const system: Event = { from: 'system' };

    it('starts with the first, or when only one is missing', () => {
        const first = contextFor(typed('first'), 'x');
        expect(play(first, text('a')).timer).toEqual({ since: 1000, seconds: 15, autoLogin: true });
        const last = contextFor(typed('last'), 'x');
        expect(play(last, text('a'), text('b')).timer).toBeNull();
        expect(play(last, text('a'), text('b'), text('c')).timer).not.toBeNull();
        expect(play(contextFor(typed('manual'), 'x'), text('a')).timer).toBeNull();
    });

    it('starts if someone disconnects, but only once', () => {
        const context = contextFor(typed('last'), 'x');
        const two = play(context, text('a'), text('b'));
        const players = context.players.map((player) => ({ ...player, connected: player.id !== 'd' }));
        const started = logic.reduce(two, system, { ...context, players });
        expect(started.timer).not.toBeNull();
        const stopped = logic.reduce(started, host({ type: 'stopTimer' }), { ...context, players });
        expect(logic.reduce(stopped, system, { ...context, players }).timer).toBeNull();
    });

    it('disappears when everyone has logged in', () => {
        const context = contextFor(typed('first'), 'x');
        const state = play(context, text('a'), text('b'), text('c'), text('d'));
        expect(state).toMatchObject({ step: 'answering', timer: null });
    });

    it('closes answering at the end, but only with auto-login', () => {
        const context = contextFor(typed('first'), 'x');
        const draft: Event = {
            from: 'player',
            playerId: 'b',
            action: { type: 'draft', answer: { text: 'typed' } },
        };
        const running = play(context, text('a'), draft);
        expect(logic.nextEventAt?.(running)).toBe(16_000);
        const timeUp = logic.reduce(running, system, at(context, 16_000));
        expect(timeUp.step).toBe('answering');
        expect(logic.nextEventAt?.(timeUp)).toBe(17_000);
        expect(logic.reduce(running, system, at(context, 16_999)).step).toBe('answering');
        const closed = logic.reduce(running, system, at(context, 17_000));
        expect(closed).toMatchObject({
            step: 'closed',
            answers: { b: { text: 'typed' } },
            awaited: ['b', 'c', 'd'],
        });
        const lenient = play(contextFor(typed('first', false), 'x'), text('a'));
        const lenientOver = logic.reduce(lenient, system, at(context, 16_000));
        expect(logic.nextEventAt?.(lenientOver)).toBeNull();
        expect(logic.reduce(lenient, system, at(context, 99_000)).step).toBe('answering');
    });

    it('cannot be stopped by the last player during the grace second', () => {
        const context = contextFor(typed('first'), 'x');
        const logIn = (now: number) =>
            ['b', 'c', 'd'].reduce(
                (state, id) => logic.reduce(state, text(id), at(context, now)),
                play(context, text('a')),
            );
        expect(logIn(15_999).timer).toBeNull();
        const late = logIn(16_000);
        expect(late).toMatchObject({ step: 'answering', timer: { since: 1000 } });
        expect(logic.reduce(late, system, at(context, 17_000)).step).toBe('closed');
    });

    it('of the host replaces the automatic one, and never closes a buzzer', () => {
        const start = host({ type: 'startTimer', seconds: 60, autoLogin: true });
        const state = play(contextFor(typed('first'), 'x'), text('a'), start);
        expect(state.timer?.seconds).toBe(60);
        const buzzed = play(contextFor(DEFAULT_ANSWER_TYPES.buzzer, 'x'), buzz('a', 1), start);
        expect(buzzed.timer).toEqual({ since: 1000, seconds: 60, autoLogin: false });
    });
});

describe('inheritance', () => {
    it('is looked up when playing, unless the round has its own values', () => {
        const inheritance: Game['inheritance'] = {
            yesNo: { points: { correct: 7 }, timer: { start: 'first', seconds: 20, autoLogin: false } },
        };
        const inherits = contextFor({ type: 'yesNo' }, 'yes', { inheritance });
        const state = play(inherits, give('a', { text: 'yes' }));
        expect(state.timer).toMatchObject({ seconds: 20, autoLogin: false });
        expect(limitsOf(inherits.game, inherits.game.rounds[0]!, 4).maxGain).toBe(7);
        const own = contextFor({ type: 'yesNo', points: { correct: 2 } }, 'yes', { inheritance });
        expect(limitsOf(own.game, own.game.rounds[0]!, 4).maxGain).toBe(2);
    });

    it('is what new rounds use', () => {
        const { answerType } = createRound(createGame('Game'));
        expect(answerType.points).toBeUndefined();
        expect(answerType.timer).toBeUndefined();
    });
});

describe('editing', () => {
    const parse = (answerType: object, answer?: unknown) =>
        gameSchema.safeParse({
            ...createGame('Game'),
            rounds: [{ question: [], answerType, answer }],
        });

    it('converts the automatic timer of older files', () => {
        const old = { type: 'buzzer', openAgain: true, bannedAfterWrong: true };
        const typeOf = (autoStartTimer: boolean) =>
            parse({ ...old, autoStartTimer }).data?.rounds[0]?.answerType;
        expect(typeOf(true)).toEqual({ ...old, timer: { start: 'buzz', seconds: 5 } });
        expect(typeOf(false)).toEqual(old);
    });

    it('checks that the answer fits to its type', () => {
        const date = { type: 'estimation', unitType: 'date' };
        expect(parse(date, '2026-12-24').success).toBe(true);
        expect(parse(date, 2026).success).toBe(false);
        expect(parse({ type: 'color' }, '#1A2B3C').success).toBe(true);
        expect(parse({ type: 'color' }, 'red').success).toBe(false);
        expect(parse({ type: 'yesNo' }, 'maybe').success).toBe(false);
        expect(parse({ type: 'multibuzzer' }, ['a', 'b']).success).toBe(true);
        expect(parse({ type: 'input', timer: { start: 'first', seconds: 7, autoLogin: true } }).success).toBe(
            false,
        );
    });

    it('keeps the answer for another type if it fits', () => {
        const change = (answer: Round['answer'], from: AnswerType, to: AnswerType) =>
            changeAnswerType({ answerType: from, ...(answer !== undefined && { answer }) }, to).answer;
        const { input, multibuzzer, yesNo, color } = DEFAULT_ANSWER_TYPES;
        expect(change('Yes', input, yesNo)).toBe('yes');
        expect(change('Paris', input, yesNo)).toBeUndefined();
        expect(change('Paris', input, multibuzzer)).toEqual(['Paris']);
        expect(change(['Paris', ''], multibuzzer, input)).toBe('Paris');
        expect(change(['Paris', 'Rome'], multibuzzer, input)).toBeUndefined();
        expect(change('1a2b3c', input, color)).toBe('#1A2B3C');
        const number: AnswerType = { type: 'estimation', unitType: 'number' };
        expect(change(5, number, { ...number, unitType: 'date' })).toBeUndefined();
    });

    it('finds what is missing', () => {
        const codes = (answerType: AnswerType, answer?: Round['answer']) =>
            findProblems(contextFor(answerType, answer).game).map(({ code }) => code);
        const choice = DEFAULT_ANSWER_TYPES.multipleChoice;
        expect(codes(choice)).toEqual(['optionMissing', 'correctOptionMissing']);
        const options = [
            { text: 'a', correct: true },
            { text: 'b', correct: false },
        ];
        expect(codes({ ...choice, options })).toEqual([]);
        expect(codes({ ...choice, options, pick: 'exactly' })).toEqual(['tooFewCorrectOptions']);
        expect(codes({ type: 'multibuzzer' })).toEqual(['answerMissing']);
        expect(codes({ type: 'multibuzzer' }, ['', ' '])).toEqual(['answerMissing']);
        expect(codes({ type: 'multibuzzer' }, ['', 'Rome'])).toEqual([]);
        expect(codes({ type: 'color' })).toEqual(['answerMissing']);
        const meters = { type: 'estimation', unitType: 'length', unit: 'meter' } as const;
        expect(codes({ ...meters, allowedUnits: [] }, 1)).toEqual(['noAllowedUnits']);
        expect(codes({ ...meters, maxDecimals: 2 }, 1.25)).toEqual([]);
        expect(codes({ ...meters, maxDecimals: 1 }, 1.25)).toEqual(['tooManyDecimals']);
        expect(codes(meters, 1.23456)).toEqual([]);
    });

    it('fills the options of rounds from media', () => {
        const template = {
            shortName: '',
            question: '?',
            answer: '%title%',
            answerHint: '',
            answerType: {
                ...DEFAULT_ANSWER_TYPES.multipleChoice,
                options: [
                    { text: '%title%', correct: true },
                    { text: 'Other', correct: false },
                ],
            },
        };
        const round = createRoundFromMedia(template, 'Rome.png', { type: 'image', value: 'Rome.png' });
        expect(round.answer).toBeUndefined();
        expect(round.answerType).toMatchObject({ options: [{ text: 'Rome' }, { text: 'Other' }] });
    });
});
