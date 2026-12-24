import { describe, expect, it } from 'vitest';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import { changeAnswerType, createGame, createRound, findProblems, roundLabel } from './editing.ts';
import { logic } from './index.ts';
import { rankEstimations, type HostAction, type PlayerAction, type RoundState } from './round.ts';
import { gameSchema, type AnswerType, type Game, type Round } from './schema.ts';

function contextFor(round: Partial<Round>): RoundContext<Game> {
    const complete: Round = {
        question: [{ type: 'text', value: 'Question?' }],
        answerType: { type: 'input' },
        answer: 'Solution',
        ...round,
    };
    return {
        game: { ...createGame('Game'), rounds: [complete] },
        roundIndex: 0,
        players: ['a', 'b', 'c'].map((id) => ({ id, connected: true })),
        now: 1000,
        moduleState: null,
    };
}

type Event = GameEvent<PlayerAction, HostAction>;
const host = (action: HostAction): Event => ({ from: 'host', action });
const buzz = (playerId: string, opening = 1): Event => ({
    from: 'player',
    playerId,
    action: { type: 'buzz', opening },
});
const write = (playerId: string, text: string): Event => ({
    from: 'player',
    playerId,
    action: { type: 'answer', answer: { text } },
});
const estimate = (playerId: string, value: number, unit?: string): Event => ({
    from: 'player',
    playerId,
    action: { type: 'answer', answer: { value, unit } },
});

function play(context: RoundContext<Game>, ...events: Event[]): RoundState {
    return events.reduce((state, event) => logic.reduce(state, event, context), logic.startRound(context));
}

function buzzer(openAgain: boolean, bannedAfterWrong: boolean): AnswerType {
    return { type: 'buzzer', openAgain, bannedAfterWrong };
}

describe('buzzer', () => {
    const wrong = host({ type: 'judgeBuzz', correct: false });
    const correct = host({ type: 'judgeBuzz', correct: true });

    it('only counts the first buzz', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        const state = play(context, buzz('b'), buzz('a'));
        expect(state).toMatchObject({ step: 'buzzed', buzzedBy: 'b' });
        expect(logic.roundResult(state, context)).toBeNull();
    });

    it('gives the point for a correct answer', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        const state = play(context, buzz('b'), correct);
        expect(state.step).toBe('revealed');
        expect(logic.roundResult(state, context)).toEqual({ b: 1 });
    });

    it('ends the round after a wrong answer without openAgain', () => {
        const context = contextFor({ answerType: buzzer(false, true) });
        const state = play(context, buzz('a'), wrong);
        expect(state.step).toBe('revealed');
        expect(logic.roundResult(state, context)).toEqual({});
    });

    it('bans players after a wrong answer if wanted', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        const state = play(context, buzz('a'), wrong);
        expect(logic.viewFor(state, 'a', context).isBanned).toBe(true);
        expect(logic.viewFor(state, 'b', context).isBanned).toBe(false);
        expect(logic.reduce(state, buzz('a', 2), context)).toBe(state);
        expect(logic.reduce(state, buzz('b', 2), context).buzzedBy).toBe('b');
    });

    it('opens again for everyone if nobody gets banned', () => {
        const context = contextFor({ answerType: buzzer(true, false) });
        const state = play(context, buzz('a'), wrong, buzz('a', 2), correct);
        expect(logic.roundResult(state, context)).toEqual({ a: 1 });
    });

    it('ignores a late buzz that belongs to an earlier opening', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        expect(play(context, buzz('a'), wrong, buzz('b', 1))).toMatchObject({ step: 'answering' });
    });

    it('can be ended by the host without a winner', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        expect(logic.roundResult(play(context, host({ type: 'endRound' })), context)).toEqual({});
    });

    it('stops a running clip, which stays stopped after a wrong answer', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        const playing = play(context, host({ type: 'clip', id: '1', command: 'play' }));
        const buzzed = logic.reduce(playing, buzz('a'), { ...context, now: 4000 });
        expect(buzzed.clips['1']).toMatchObject({ playing: false, position: 3 });
        expect(logic.reduce(buzzed, wrong, context).clips['1']?.playing).toBe(false);
    });
});

describe('input', () => {
    const close = host({ type: 'closeAnswering' });
    const confirm = host({ type: 'confirm' });
    const context = contextFor({ answer: 'New  York' });

    it('marks answers that match the solution', () => {
        const state = play(context, write('a', '  new york '), write('b', 'Newyork'), close);
        expect(state).toMatchObject({ step: 'judging', correct: ['a'] });
        expect(logic.roundResult(state, context)).toBeNull();
    });

    it('lets the host change every mark before confirming', () => {
        const state = play(
            context,
            write('a', 'New York'),
            write('b', 'NYC'),
            close,
            host({ type: 'mark', playerId: 'a', correct: false }),
            host({ type: 'mark', playerId: 'b', correct: true }),
            host({ type: 'mark', playerId: 'c', correct: true }), // has not answered
            confirm,
        );
        expect(logic.roundResult(state, context)).toEqual({ b: 1 });
    });

    it('does not accept a second answer, an empty one, or one after closing', () => {
        const state = play(context, write('a', 'first'), write('a', 'second'), close, write('b', 'late'));
        expect(state.answers).toEqual({ a: { text: 'first' } });
        const schema = logic.playerActionSchema;
        expect(schema.safeParse({ type: 'answer', answer: { text: '  ' } }).success).toBe(false);
        expect(schema.safeParse({ type: 'answer', answer: { text: 'x'.repeat(201) } }).success).toBe(false);
        expect(play(context, estimate('a', 5), buzz('a')).answers).toEqual({});
    });

    it('never shows answers or the solution before the reveal', () => {
        const answered = play(context, write('a', 'secret'));
        const view = logic.viewFor(answered, 'b', context);
        expect(view).toMatchObject({ answered: ['a'], ownAnswer: null, revealed: null });
        expect(JSON.stringify(view)).not.toMatch(/secret|York/);
        expect(logic.viewFor(answered, 'a', context).ownAnswer).toEqual({ text: 'secret' });

        const judging = logic.reduce(answered, close, context);
        expect(JSON.stringify(logic.viewFor(judging, 'b', context))).not.toMatch(/secret|York/);

        const revealed = logic.reduce(judging, confirm, context);
        expect(logic.viewFor(revealed, 'b', context).revealed).toEqual({
            solution: 'New  York',
            answers: { a: { text: 'secret' } },
            correct: [],
        });
    });

    it('sends views that match their own schema', () => {
        const state = play(context, write('a', 'x'), close, confirm);
        const view = logic.viewFor(state, 'a', context);
        expect(logic.playerViewSchema.parse(JSON.parse(JSON.stringify(view)))).toEqual(view);
    });
});

describe('estimation', () => {
    const finish = [host({ type: 'closeAnswering' }), host({ type: 'confirm' })];
    const meters = contextFor({
        answerType: { type: 'estimation', unitType: 'length', unit: 'meter' },
        answer: 828,
    });

    it('gives the point to the closest player', () => {
        const state = play(
            meters,
            estimate('a', 1, 'kilometer'),
            estimate('b', 800, 'meter'),
            estimate('c', 5, 'centimeter'),
            ...finish,
        );
        expect(logic.roundResult(state, meters)).toEqual({ b: 1 });
        const ranking = rankEstimations(meters.game.rounds[0]!, state.answers);
        expect(ranking.map(({ playerId }) => playerId)).toEqual(['b', 'a', 'c']);
        expect(ranking.map(({ converted }) => converted)).toEqual([null, 1000, 0.05]);
    });

    it('gives the point to all equally close players, also with different units', () => {
        const state = play(
            meters,
            estimate('a', 838, 'meter'),
            estimate('b', 0.818, 'kilometer'),
            estimate('c', 700, 'meter'),
            ...finish,
        );
        expect(logic.roundResult(state, meters)).toEqual({ a: 1, b: 1 });
    });

    it('compares temperatures correctly', () => {
        const context = contextFor({
            answerType: { type: 'estimation', unitType: 'temperature', unit: 'celsius' },
            answer: 100,
        });
        const state = play(
            context,
            estimate('a', 212, 'fahrenheit'),
            estimate('b', 101, 'celsius'),
            ...finish,
        );
        expect(logic.roundResult(state, context)).toEqual({ a: 1 });
    });

    it('only accepts units of the right type', () => {
        const state = play(meters, estimate('a', 1, 'liter'), estimate('b', 1), estimate('c', 1, 'meter'));
        expect(Object.keys(state.answers)).toEqual(['c']);
        const plain = contextFor({ answerType: { type: 'estimation', unitType: 'number' }, answer: 5 });
        expect(Object.keys(play(plain, estimate('a', 1, 'meter'), estimate('b', 1)).answers)).toEqual(['b']);
    });

    it('works with a custom unit and without any answers', () => {
        const goals = contextFor({
            answerType: { type: 'estimation', unitType: 'custom', unit: 'Goals' },
            answer: 171,
        });
        expect(logic.roundResult(play(goals, estimate('a', 170), ...finish), goals)).toEqual({ a: 1 });
        expect(logic.roundResult(play(goals, ...finish), goals)).toEqual({});
    });
});

describe('editing', () => {
    it('copies the defaults into new rounds', () => {
        const game = { ...createGame('Game'), defaults: { answerType: { type: 'input' } as const } };
        expect(createRound(game).answerType).toEqual({ type: 'input' });
        expect(createRound(createGame('')).answerType).toEqual(buzzer(true, true));
    });

    it('keeps the answer when switching the type if possible', () => {
        const estimation: AnswerType = { type: 'estimation', unitType: 'number' };
        const round = (answer?: string | number): Round => ({
            question: [],
            answerType: { type: 'input' },
            ...(answer !== undefined && { answer }),
        });
        expect(changeAnswerType(round('text'), buzzer(true, true)).answer).toBe('text');
        expect(changeAnswerType(round('1 234.5'), estimation).answer).toBe(1234.5);
        expect(changeAnswerType(round('text'), estimation).answer).toBeUndefined();
        expect(changeAnswerType({ ...round(42), answerType: estimation }, { type: 'input' }).answer).toBe(
            '42',
        );
    });

    it('finds unfinished rounds', () => {
        const game = createGame('Game');
        const problems = findProblems({
            ...game,
            rounds: [
                createRound(game),
                { question: [], answerType: { type: 'estimation', unitType: 'custom' }, answer: 0 },
            ],
        });
        expect(problems).toEqual([
            { code: 'textMissing', roundIndex: 0 },
            { code: 'answerMissing', roundIndex: 0 },
            { code: 'questionMissing', roundIndex: 1 },
            { code: 'unitMissing', roundIndex: 1 },
        ]);
    });

    it('describes rounds by short name or question', () => {
        const round = createRound(createGame(''));
        expect(roundLabel(round)).toBe('');
        expect(roundLabel({ ...round, question: [{ type: 'text', value: ' Who? ' }] })).toBe('Who?');
        expect(roundLabel({ ...round, shortName: 'Short' })).toBe('Short');
    });

    it('checks the structure of game.json', () => {
        const valid = { ...createGame('Game'), rounds: [createRound(createGame(''))] };
        const parses = (round: object) =>
            gameSchema.safeParse({ ...valid, rounds: [{ ...valid.rounds[0], ...round }] }).success;
        expect(parses({})).toBe(true);
        expect(parses({ answer: 5 })).toBe(false);
        expect(parses({ question: [{ type: 'image', value: '../../secret.png' }] })).toBe(false);
        const estimation = { type: 'estimation', unitType: 'length', unit: 'liter' };
        expect(parses({ answerType: estimation })).toBe(false);
        expect(parses({ answerType: { ...estimation, unit: 'meter' }, answer: 5 })).toBe(true);
    });
});
