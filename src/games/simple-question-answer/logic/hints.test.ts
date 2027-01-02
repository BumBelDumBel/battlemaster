import { describe, expect, it } from 'vitest';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import {
    createGame,
    createRoundFromMedia,
    DEFAULT_ANSWER_TYPES,
    findProblems,
    listAssets,
} from './editing.ts';
import { logic } from './index.ts';
import { limitsOf } from './judging.ts';
import { totalPoints, type HostAction, type PlayerAction, type RoundState } from './round.ts';
import { gameSchema, type Game, type HintsType, type Round } from './schema.ts';

type Event = GameEvent<PlayerAction, HostAction>;

const host = (action: HostAction): Event => ({ from: 'host', action });
const buzz = (playerId: string, opening: number): Event => ({
    from: 'player',
    playerId,
    action: { type: 'buzz', opening },
});
const judge = (correct: boolean) => host({ type: 'judgeBuzz', correct });
const next = host({ type: 'nextStep' });
const system: Event = { from: 'system' };

const HINTS = [{ text: 'hard' }, { image: 'picture.png' }, { text: 'easy' }];

function contextFor(changes: Partial<HintsType> = {}): RoundContext<Game> {
    const round: Round = {
        question: [{ type: 'text', value: 'Which game is this?' }],
        answerType: { ...DEFAULT_ANSWER_TYPES.hints, hints: HINTS, ...changes },
        answer: 'Tetris',
    };
    return {
        game: { ...createGame('Game'), rounds: [round] },
        roundIndex: 0,
        players: ['a', 'b', 'c'].map((id) => ({ id, connected: true })),
        now: 0,
        roundPoints: {},
        moduleState: null,
    };
}

function play(context: RoundContext<Game>, ...events: [now: number, event: Event][]): RoundState {
    return events.reduce(
        (state, [now, event]) => logic.reduce(state, event, { ...context, now }),
        logic.startRound(context),
    );
}

describe('hints', () => {
    it('only start by themselves if this is chosen', () => {
        const context = contextFor();
        const state = logic.startRound(context);
        // Without a hint, nobody can buzz.
        expect(logic.viewFor(state, 'a', context).isLocked).toBe(true);
        expect(logic.reduce(state, buzz('a', 1), context)).toBe(state);
        expect(logic.reduce(state, next, context)).toMatchObject({ isLocked: false, steps: { index: 0 } });
        expect(state.steps).toMatchObject({ index: 0, hasStarted: false, since: null });
        expect(logic.nextEventAt?.(state)).toBeNull();
        const started = play(context, [5000, host({ type: 'startSteps' })]);
        expect(started.isLocked).toBe(false);
        expect(logic.nextEventAt?.(started)).toBe(15_000);
        // Files without this setting still work.
        const { start: _start, ...answerType } = DEFAULT_ANSWER_TYPES.hints;
        const game = { ...context.game, rounds: [{ question: [], answerType }] };
        expect(gameSchema.parse(game).rounds[0]?.answerType).toMatchObject({ start: 'manual' });
    });

    it('follow each other every 10 seconds', () => {
        const context = contextFor({ start: 'round' });
        const state = logic.startRound(context);
        expect(state.steps).toMatchObject({ index: 0, count: 3, since: 0 });
        expect(logic.nextEventAt?.(state)).toBe(10_000);
        expect(play(context, [10_000, system]).steps).toMatchObject({ index: 1, since: 10_000 });
        // The last one stays.
        const last = play(context, [10_000, system], [20_000, system]);
        expect(last.steps?.index).toBe(2);
        expect(logic.nextEventAt?.(last)).toBeNull();
    });

    it('are worth one point for each that is still hidden, plus one', () => {
        const context = contextFor({ start: 'round' });
        expect(totalPoints(play(context, [0, buzz('a', 1)], [0, judge(true)]))).toEqual({ a: 3 });
        expect(totalPoints(play(context, [0, next], [0, buzz('a', 1)], [0, judge(true)]))).toEqual({ a: 2 });
        expect(totalPoints(play(context, [0, next], [0, next], [0, buzz('a', 1)], [0, judge(true)]))).toEqual(
            { a: 1 },
        );
    });

    it('give points to all others after a wrong answer, and let the player wait for the next one', () => {
        const context = contextFor({ start: 'round' });
        const wrong = play(context, [0, buzz('a', 1)], [5000, judge(false)]);
        expect(totalPoints(wrong)).toEqual({ b: 1, c: 1 });
        expect(wrong).toMatchObject({ step: 'answering', banned: ['a'], waiting: ['a'] });
        // Everyone has the whole time again to think about the current hint.
        expect(logic.nextEventAt?.(wrong)).toBe(15_000);
        expect(logic.reduce(wrong, next, { ...context, now: 6000 })).toMatchObject({
            banned: [],
            waiting: [],
        });
    });

    it('have limits that depend on their number', () => {
        const { game } = contextFor();
        // Both others can be wrong three times.
        expect(limitsOf(game, game.rounds[0]!, 3)).toEqual({ maxGain: 9, maxLoss: 0, rightAnswer: 3 });
        const once = contextFor({ buzzAgain: 'endRound' }).game;
        expect(limitsOf(once, once.rounds[0]!, 3)).toEqual({ maxGain: 3, maxLoss: 0, rightAnswer: 3 });
    });
});

describe('editing hints', () => {
    it('finds empty ones and lists their pictures', () => {
        const { game } = contextFor();
        expect(gameSchema.parse(game)).toEqual(game);
        expect(findProblems(game)).toEqual([]);
        expect(listAssets(game)).toEqual(['picture.png']);
        const unfinished = contextFor({ hints: [{ text: ' ' }, { text: 'x' }] }).game;
        expect(findProblems(unfinished)).toMatchObject([{ code: 'hintMissing', field: 'hints' }]);
    });

    it('fills in the name of a file', () => {
        const round = createRoundFromMedia(
            {
                shortName: '',
                question: '',
                answer: '%title%',
                answerHint: '',
                answerType: { ...DEFAULT_ANSWER_TYPES.hints, hints: [{ text: 'Not %title%' }, {}] },
            },
            'Tetris.png',
            { type: 'image', value: 'Tetris.png' },
        );
        expect(round).toMatchObject({
            answer: 'Tetris',
            answerType: { hints: [{ text: 'Not Tetris' }, {}] },
        });
    });
});
