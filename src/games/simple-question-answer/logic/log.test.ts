import { describe, expect, it } from 'vitest';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import { en } from '../texts/en.ts';
import { createGame } from './editing.ts';
import { logic } from './index.ts';
import { describeEvents, ROUND_EVENTS } from './log.ts';
import { type HostAction, type PlayerAction, type RoundState } from './round.ts';
import type { AnswerType, Game, Round } from './schema.ts';

type Event = GameEvent<PlayerAction, HostAction>;
const host = (action: HostAction): Event => ({ from: 'host', action });
const player = (playerId: string, action: PlayerAction): Event => ({ from: 'player', playerId, action });
const buzz = (playerId: string, opening = 1) => player(playerId, { type: 'buzz', opening });
const write = (playerId: string, text: string) => player(playerId, { type: 'answer', answer: { text } });

/** Plays a round like the session of the host, and returns everything that was logged. */
function logged(round: Partial<Round>, steps: [now: number, event: Event][], game: Partial<Game> = {}) {
    const complete: Round = {
        question: [{ type: 'text', value: 'Question?' }],
        answerType: { type: 'input' },
        answer: 'Solution',
        ...round,
    };
    const points: Record<string, number> = { a: 5, b: 5, c: 5 };
    const context = (now: number): RoundContext<Game> => ({
        game: { ...createGame('Game'), rounds: [complete], ...game },
        roundIndex: 0,
        players: ['a', 'b', 'c'].map((id) => ({ id, connected: true })),
        now,
        roundPoints: { ...points },
        moduleState: null,
    });
    const log: string[] = [];
    const add = (before: RoundState | null, after: RoundState, event: Event, now: number) => {
        for (const { code, playerIds = [], values = {} } of describeEvents(
            before,
            after,
            event,
            context(now),
        )) {
            log.push([code, ...playerIds, ...Object.values(values)].join(' '));
        }
    };
    let state = logic.startRound(context(0));
    add(null, state, { from: 'system' }, 0);
    for (const [now, event] of steps) {
        const next = logic.reduce(state, event, context(now));
        if (next === state) continue;
        add(state, next, event, now);
        for (const change of next.pointChanges.slice(state.pointChanges.length)) {
            for (const [id, value] of Object.entries(change)) points[id] = (points[id] ?? 0) + value;
        }
        state = next;
    }
    return log;
}

describe('log of a round', () => {
    it('has a text for everything', () => {
        const texts = Object.keys(en.log).map((key) => key.replace(/_(one|other)$/, ''));
        expect(new Set(texts)).toEqual(new Set(ROUND_EVENTS));
    });

    it('tells who has buzzed, and what it was worth', () => {
        const answerType: AnswerType = {
            type: 'buzzer',
            openAgain: true,
            bannedAfterWrong: false,
            points: { correct: 2, wrong: 1, wrongEffect: 'others' },
        };
        const log = logged({ answerType }, [
            [0, buzz('b')],
            [0, buzz('a')],
            [0, host({ type: 'judgeBuzz', correct: false })],
            [0, host({ type: 'setBanned', playerId: 'b', banned: true })],
            [0, host({ type: 'setBanned', playerId: 'b', banned: false })],
            [0, buzz('c', 2)],
            [0, host({ type: 'judgeBuzz', correct: true })],
        ]);
        expect(log).toEqual([
            'buzzed b',
            'judgedWrong b',
            'pointsWrongOther a 1 6',
            'pointsWrongOther c 1 6',
            'banned b',
            'allowed b',
            'buzzed c',
            'judgedCorrect c',
            'pointsCorrect c 2 8',
        ]);
    });

    it('follows a growing tolerance', () => {
        const answerType: AnswerType = {
            type: 'tolerance',
            unitType: 'year',
            steps: [0, 3],
            start: 'manual',
            buzzAgain: 'never',
        };
        expect(
            logged({ answerType, answer: 1971 }, [
                [1000, host({ type: 'startSteps' })],
                [2000, buzz('a')],
                [3000, host({ type: 'guess', value: 1980 })],
                [8000, { from: 'system' }],
                [9000, buzz('b', 2)],
                [9500, host({ type: 'guess', value: 1974 })],
            ]),
        ).toEqual([
            'growthStarted',
            'buzzed a',
            'judgedWrong a',
            'pointsWrongOther b 1 6',
            'pointsWrongOther c 1 6',
            'toleranceGrown 3',
            'buzzed b',
            'judgedCorrect b',
            'pointsCorrect b 1 7',
        ]);
    });

    it('follows hints and what they are worth', () => {
        const answerType: AnswerType = {
            type: 'hints',
            hints: [{ text: 'hard' }, { text: 'easy' }],
            start: 'manual',
            buzzAgain: 'never',
        };
        expect(
            logged({ answerType, answer: 'x' }, [
                [0, host({ type: 'startSteps' })],
                [10_000, { from: 'system' }],
                [11_000, buzz('a')],
                [12_000, host({ type: 'judgeBuzz', correct: true })],
            ]),
        ).toEqual(['hintsStarted', 'hintShown 2', 'buzzed a', 'judgedCorrect a', 'pointsCorrect a 1 6']);
    });

    it('follows an order that is revealed place by place', () => {
        const answerType: AnswerType = {
            type: 'order',
            items: [{ text: '1' }, { text: '2' }, { text: '3' }],
        };
        const reveal = (index: number) => host({ type: 'reveal', index });
        expect(
            logged({ answerType }, [
                [0, player('a', { type: 'answer', answer: { order: [0, 1, 2] } })],
                [0, player('b', { type: 'answer', answer: { order: [1, 0, 2] } })],
                [0, player('c', { type: 'answer', answer: { order: [1, 2, 0] } })],
                [0, host({ type: 'closeAnswering' })],
                [0, host({ type: 'showAnswers' })],
                [0, reveal(2)],
                [0, reveal(0)],
                [0, reveal(1)],
            ]),
        ).toEqual([
            'loggedIn a',
            'loggedIn b',
            'loggedIn c',
            'closedByHost',
            'answersShown',
            'placeShown 3',
            'placeShown 1',
            'placeShown 2',
            'counted a 3',
            'counted b 1',
            'counted c 0',
            'pointsCorrect a 1 6',
        ]);
    });

    it('follows typed answers up to the points', () => {
        const draft = player('c', { type: 'draft', answer: { text: 'typing' } });
        const log = logged({}, [
            [0, write('a', 'solution')],
            [0, write('b', 'wrong')],
            [0, draft],
            [0, host({ type: 'free', playerIds: ['a', 'b'] })],
            [0, write('a', 'solution')],
            [0, host({ type: 'closeAnswering' })],
            [0, host({ type: 'reopen' })],
            [0, host({ type: 'closeAnswering' })],
            [0, host({ type: 'showAnswer', playerId: 'b' })],
            [0, host({ type: 'showSolution' })],
            [0, host({ type: 'confirm' })],
        ]);
        expect(log).toEqual([
            'loggedIn a',
            'loggedIn b',
            'freed a b',
            'loggedIn a',
            'closedByHost',
            'reopened',
            'closedByHost',
            'answerShown b',
            'solutionShown',
            'judgedCorrect a',
            'judgedWrong b c',
            'pointsCorrect a 1 6',
        ]);
    });

    it('separates the bonus for an exact answer', () => {
        const answerType: AnswerType = {
            type: 'estimation',
            unitType: 'number',
            points: { strategy: 'closest', closest: 1, bonus: 2 },
        };
        const estimate = player('a', { type: 'answer', answer: { value: 10 } });
        const log = logged({ answerType, answer: 10 }, [
            [0, estimate],
            [0, host({ type: 'closeAnswering' })],
            [0, host({ type: 'showSolution' })],
        ]);
        expect(log.slice(2)).toEqual(['solutionShown', 'pointsClose a 1 6', 'pointsBonus a 2 8']);
    });

    it('tells when the timer starts, stops, and runs out', () => {
        const start = host({ type: 'startTimer', seconds: 5, autoLogin: true });
        const system: Event = { from: 'system' };
        const log = logged({}, [
            [0, start],
            [1000, host({ type: 'stopTimer' })],
            [2000, start],
            [7000, system],
            [7500, system],
            [8000, system],
        ]);
        expect(log).toEqual(['timerStarted 5', 'timerStopped', 'timerStarted 5', 'timeUp', 'closedByTimer']);
    });

    it('also notices the end of a timer that closes nothing, but only once', () => {
        const answerType: AnswerType = { type: 'buzzer', openAgain: true, bannedAfterWrong: false };
        const log = logged({ answerType }, [
            [0, buzz('a')],
            [0, host({ type: 'startTimer', seconds: 5, autoLogin: false })],
            [5000, { from: 'system' }],
            [6000, { from: 'system' }],
            [7000, host({ type: 'stopTimer' })],
            [8000, host({ type: 'endRound' })],
        ]);
        expect(log).toEqual(['buzzed a', 'timerStarted 5', 'timeUp', 'endedEarly']);
    });

    it('names the files of media', () => {
        const image = { coverBefore: true, coverOnBuzz: true };
        const question: Round['question'] = [
            { type: 'image', value: 'assets/cat.png', playback: image },
            {
                type: 'video',
                value: 'assets/film.mp4',
                playback: { autoStart: true, coverBefore: false, coverStopped: true },
            },
            { type: 'audio', value: 'assets/song.mp3' },
        ];
        const answerType: AnswerType = { type: 'buzzer', openAgain: true, bannedAfterWrong: false };
        const clip = (id: string, command: 'play' | 'stop' | 'restart' | 'ended') =>
            host({ type: 'clip', id, command });
        const log = logged({ question, answerType }, [
            [0, host({ type: 'setCovered', id: '0', covered: false })],
            [0, clip('2', 'play')],
            [1000, clip('2', 'restart')],
            [2000, clip('2', 'ended')],
            [3000, buzz('a')],
            [4000, host({ type: 'judgeBuzz', correct: true })],
            [5000, host({ type: 'seek', id: '2', position: 3 })],
        ]);
        expect(log).toEqual([
            'mediaStarted film.mp4',
            'mediaUncovered cat.png',
            'mediaStopped film.mp4',
            'mediaStarted song.mp3',
            'mediaRestarted song.mp3',
            'mediaEnded song.mp3',
            'buzzed a',
            'mediaCovered cat.png',
            'judgedCorrect a',
            'pointsCorrect a 1 6',
        ]);
    });

    it('only mentions once that the effects of an image were skipped', () => {
        const question: Round['question'] = [
            { type: 'image', value: 'assets/cat.png', effects: [{ type: 'blur', seconds: 10 } as never] },
        ];
        const log = logged({ question }, [
            [0, host({ type: 'clip', id: '0', command: 'play' })],
            [1000, host({ type: 'endRound' })],
            [2000, host({ type: 'forward', id: '0' })],
            [4000, { from: 'system' }],
        ]);
        expect(log).toEqual(['mediaStarted cat.png', 'endedEarly', 'effectsSkipped cat.png']);
    });
});
