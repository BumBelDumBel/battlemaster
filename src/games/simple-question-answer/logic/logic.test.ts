import { describe, expect, it } from 'vitest';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import {
    changeAnswerType,
    createGame,
    createRound,
    findProblems,
    roundLabel,
    createRoundFromMedia,
    type RoundTemplate,
} from './editing.ts';
import { logic } from './index.ts';
import { rankAnswers } from './judging.ts';
import { effectsOf } from './media.ts';
import { totalPoints, type HostAction, type PlayerAction, type RoundState } from './round.ts';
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
        roundPoints: {},
        moduleState: null,
    };
}

/** What the round gives in total, or null if it is not over. */
const resultOf = (state: RoundState, _context: RoundContext<Game>) =>
    logic.isFinished(state) ? totalPoints(state) : null;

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
const draft = (playerId: string, text: string | null): Event => ({
    from: 'player',
    playerId,
    action: { type: 'draft', answer: text === null ? null : { text } },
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
        expect(resultOf(state, context)).toBeNull();
    });

    it('starts the timer with every buzz if wanted', () => {
        const manual = contextFor({ answerType: buzzer(true, false) });
        expect(play(manual, buzz('a')).timer).toBeNull();
        const context = contextFor({
            answerType: {
                type: 'buzzer',
                openAgain: true,
                bannedAfterWrong: false,
                timer: { start: 'buzz', seconds: 10 },
            },
        });
        expect(play(context).timer).toBeNull();
        expect(play(context, buzz('a')).timer?.since).toBe(context.now);
        const open = play(context, buzz('a'), wrong);
        expect(open.timer).toBeNull();
        const later = { ...context, now: context.now + 5000 };
        expect(logic.reduce(open, buzz('b', 2), later).timer?.since).toBe(later.now);
    });

    it('gives the point for a correct answer', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        const state = play(context, buzz('b'), correct);
        expect(state.step).toBe('finished');
        expect(resultOf(state, context)).toEqual({ b: 1 });
    });

    it('ends the round after a wrong answer without openAgain', () => {
        const context = contextFor({ answerType: buzzer(false, true) });
        const state = play(context, buzz('a'), wrong);
        expect(state.step).toBe('finished');
        expect(resultOf(state, context)).toEqual({});
    });

    it('bans players after a wrong answer if wanted', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        const state = play(context, buzz('a'), wrong);
        // Everyone can see who is banned.
        expect(logic.viewFor(state, 'b', context).banned).toEqual(['a']);
        expect(logic.reduce(state, buzz('a', 2), context)).toBe(state);
        expect(logic.reduce(state, buzz('b', 2), context).buzzedBy).toBe('b');
    });

    it('opens again for everyone if nobody gets banned', () => {
        const context = contextFor({ answerType: buzzer(true, false) });
        const state = play(context, buzz('a'), wrong, buzz('a', 2), correct);
        expect(resultOf(state, context)).toEqual({ a: 1 });
    });

    it('ignores a late buzz that belongs to an earlier opening', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        expect(play(context, buzz('a'), wrong, buzz('b', 1))).toMatchObject({ step: 'answering' });
    });

    it('can be ended by the host without a winner', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        expect(resultOf(play(context, host({ type: 'endRound' })), context)).toEqual({});
    });

    it('lets the host ban players and allow them again', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        const ban = (playerId: string, banned: boolean) => host({ type: 'setBanned', playerId, banned });
        const banned = play(context, ban('b', true), buzz('b'));
        expect(banned).toMatchObject({ step: 'answering', banned: ['b'] });
        const allowed = play(context, buzz('a'), wrong, ban('a', false), buzz('a', 2));
        expect(allowed).toMatchObject({ step: 'buzzed', buzzedBy: 'a', wrongBuzzes: [] });
        // Whoever is answering may finish, and is only banned after that.
        const during = play(contextFor({ answerType: buzzer(true, false) }), buzz('a'), ban('a', true));
        expect(during).toMatchObject({ step: 'buzzed', buzzedBy: 'a' });
        expect(logic.reduce(during, wrong, context).banned).toEqual(['a']);
        expect(play(context, buzz('a'), correct, ban('b', true)).banned).toEqual([]);
    });

    it('can be ended without a point while someone is answering', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        const state = play(context, buzz('a'), host({ type: 'endRound' }));
        expect(resultOf(state, context)).toEqual({});
        expect(logic.viewFor(state, 'b', context).solution).toBe('Solution');
    });

    it('has a timer that only runs while someone is answering', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        const start = host({ type: 'startTimer', seconds: 5, autoLogin: true });
        expect(play(context, start).timer).toBeNull();
        const running = play(context, buzz('a'), start);
        expect(logic.viewFor(running, 'b', context).timer?.since).toBe(1000);
        expect(logic.reduce(running, start, { ...context, now: 3000 }).timer?.since).toBe(3000);
        // It never decides anything.
        expect(running.step).toBe('buzzed');
        expect(logic.reduce(running, wrong, context).timer).toBeNull();
    });

    it('stops a running clip, which stays stopped after a wrong answer', () => {
        const context = contextFor({ answerType: buzzer(true, true) });
        const playing = play(context, host({ type: 'clip', id: '1', command: 'play' }));
        const buzzed = logic.reduce(playing, buzz('a'), { ...context, now: 4000 });
        expect(buzzed.clips['1']).toMatchObject({ playing: false, position: 3 });
        expect(logic.reduce(buzzed, wrong, context).clips['1']?.playing).toBe(false);
    });
});

describe('media', () => {
    const image = { type: 'image', value: 'a.png' } as const;
    const video = { type: 'video', value: 'b.mp4' } as const;
    const audio = { type: 'audio', value: 'c.mp3' } as const;
    const clip = (id: string, command: 'play' | 'stop' | 'ended') => host({ type: 'clip', id, command });
    const cover = (id: string, covered: boolean) => host({ type: 'setCovered', id, covered });
    const answerType = buzzer(true, false);
    const coveredBy = (context: RoundContext<Game>, ...events: Event[]) => play(context, ...events).covered;

    it('covers videos while they are not playing, as before there were settings', () => {
        const context = contextFor({ question: [image, video, audio], answerType });
        expect(play(context)).toMatchObject({ covered: ['1'], clips: {} });
        expect(coveredBy(context, clip('1', 'play'))).toEqual([]);
        for (const last of [clip('1', 'stop'), clip('1', 'ended'), clip('2', 'play'), buzz('a')]) {
            expect(coveredBy(context, clip('1', 'play'), last)).toEqual(['1']);
        }
        const solved = play(context, buzz('a'), host({ type: 'judgeBuzz', correct: true }));
        expect(solved.covered).toEqual([]);
        expect(logic.reduce(solved, cover('0', true), context)).toBe(solved);
        // Also stays visible while stopped.
        expect(
            logic.reduce(logic.reduce(solved, clip('1', 'play'), context), clip('1', 'stop'), context)
                .covered,
        ).toEqual([]);
    });

    it('covers images until the host shows them, and again after a buzz', () => {
        const playback = { coverBefore: true, coverOnBuzz: true };
        const context = contextFor({ question: [{ ...image, playback }, audio], answerType });
        expect(coveredBy(context)).toEqual(['0']);
        expect(coveredBy(context, cover('0', false))).toEqual([]);
        const wrong = host({ type: 'judgeBuzz', correct: false });
        expect(coveredBy(context, cover('0', false), buzz('a'), wrong)).toEqual(['0']);
        // There is nothing to cover.
        expect(coveredBy(context, cover('1', true), cover('7', true))).toEqual(['0']);
    });

    it('starts only the first clip automatically, and covers the others', () => {
        const autoStart = { autoStart: true, coverBefore: true, coverStopped: false };
        const context = contextFor({ question: [image, video, video], answerType });
        context.game.media = { video: autoStart };
        expect(play(context)).toMatchObject({ covered: ['2'], clips: { 1: { playing: true, since: 1000 } } });
        expect(coveredBy(context, buzz('a'))).toEqual(['2']);
        expect(logic.findProblems(context.game)).toMatchObject([
            { code: 'severalAutoStarts', severity: 'warning' },
        ]);
    });

    it('lets an audio play on after a buzz if wanted', () => {
        const playback = { autoStart: true, stopOnBuzz: false };
        const context = contextFor({ question: [{ ...audio, playback }], answerType });
        expect(play(context, buzz('a')).clips['0']?.playing).toBe(true);
    });

    describe('of the answer', () => {
        const answerMedia = [
            { type: 'image', value: 'd.png' },
            { type: 'video', value: 'e.mp4', autoStart: true },
            { type: 'audio', value: 'f.mp3', autoStart: true },
        ] as Round['answerMedia'];

        it('starts with the solution, and stops a clip of the question', () => {
            const context = contextFor({ question: [audio], answerMedia, answerType });
            const playing = play(context, clip('0', 'play'));
            const solved = logic.reduce(playing, host({ type: 'endRound' }), context);
            expect(solved.clips).toMatchObject({ 0: { playing: false }, a1: { playing: true } });
            expect(solved.clips).not.toHaveProperty('a2');
            // Not again with the points.
            const stopped = logic.reduce(solved, clip('a1', 'stop'), context);
            expect(logic.reduce(stopped, host({ type: 'confirm' }), context).clips.a1?.playing).toBe(false);
            expect(logic.findProblems(context.game)).toMatchObject([
                { code: 'severalAnswerAutoStarts', field: 'answerMedia', severity: 'warning' },
            ]);
            expect(logic.listAssets(context.game)).toEqual(['c.mp3', 'd.png', 'e.mp4', 'f.mp3']);
        });

        it('starts only once if the host still has to confirm the points', () => {
            const context = contextFor({ answer: 'x', answerMedia });
            const solution = play(
                context,
                write('a', 'y'),
                host({ type: 'closeAnswering' }),
                host({ type: 'showSolution' }),
            );
            expect(solution.clips.a1?.playing).toBe(true);
            const stopped = logic.reduce(solution, clip('a1', 'stop'), context);
            expect(logic.reduce(stopped, host({ type: 'confirm' }), context).clips.a1?.playing).toBe(false);
        });

        it('cannot be played, scrubbed or covered before the solution', () => {
            const context = contextFor({ question: [image], answerMedia, answerType });
            const open = play(context);
            for (const event of [
                clip('a1', 'play'),
                cover('a1', true),
                host({ type: 'seek', id: 'a1', position: 3 }),
            ]) {
                expect(logic.reduce(open, event, context)).toBe(open);
            }
        });
    });

    describe('with effects', () => {
        const at = (state: RoundState, event: Event, context: RoundContext<Game>, now: number) =>
            logic.reduce(state, event, { ...context, now });
        const time: Event = { from: 'system' };
        const effects = [
            { type: 'blur', offset: 2, length: 8, strength: 100, curve: 0 },
            { type: 'move', offset: 0, length: 5, strength: 50, curve: 0, motion: 'wiggle' },
        ] as const;

        it('ends an image by itself, and does not cover it then', () => {
            const context = contextFor({ question: [image, audio], answerType });
            context.game.media = { effects: [...effects] };
            const playing = play(context, clip('0', 'play'));
            expect(logic.nextEventAt?.(playing)).toBe(11_000);
            expect(at(playing, time, context, 10_999)).toBe(playing);
            const over = at(playing, time, context, 11_000);
            expect(over).toMatchObject({ covered: [], clips: { 0: { ended: true, position: 10 } } });
            expect(logic.nextEventAt?.(over)).toBeNull();
            // Every other stop does.
            for (const stop of [buzz('a'), clip('0', 'stop'), clip('1', 'play')]) {
                expect(at(playing, stop, context, 5000)).toMatchObject({
                    covered: ['0'],
                    clips: { 0: { playing: false, position: 4 } },
                });
            }
            // Even if the buzz is faster than the timer.
            expect(at(playing, buzz('a'), context, 11_500).covered).toEqual([]);
        });

        it('lets the rest run out quickly after the solution', () => {
            const context = contextFor({ question: [{ ...image, effects: [...effects] }], answerType });
            const forward = host({ type: 'forward', id: '0' });
            const stopped = at(play(context, clip('0', 'play')), buzz('a'), context, 5000);
            expect(at(stopped, forward, context, 5000)).toBe(stopped);
            const solved = at(stopped, host({ type: 'judgeBuzz', correct: true }), context, 6000);
            expect(solved.covered).toEqual([]);
            const fast = at(solved, forward, context, 7000);
            expect(logic.nextEventAt?.(fast)).toBe(8500);
            expect(at(fast, time, context, 8500).clips['0']).toMatchObject({ ended: true, position: 10 });
            // Images cannot be scrubbed.
            expect(at(solved, host({ type: 'seek', id: '0', position: 1 }), context, 7000)).toBe(solved);
        });

        it('stops images when answering is closed, but no videos', () => {
            const context = contextFor({ question: [{ ...image, effects: [...effects] }, video] });
            const close = host({ type: 'closeAnswering' });
            expect(play(context, clip('0', 'play'), close)).toMatchObject({
                covered: ['1', '0'],
                clips: { 0: { playing: false } },
            });
            expect(play(context, clip('1', 'play'), close).clips['1']?.playing).toBe(true);
        });

        it('removes those of a video after the solution, which plays on', () => {
            const context = contextFor({ question: [video], answerType });
            context.game.media = { effects: [], videoEffects: [...effects] };
            const remove = host({ type: 'forward', id: '0' });
            const playing = play(context, clip('0', 'play'));
            // Only the browser knows when a video ends.
            expect(logic.nextEventAt?.(playing)).toBeNull();
            expect(at(playing, remove, context, 2000)).toBe(playing);
            const solved = at(playing, host({ type: 'endRound' }), context, 4000);
            const removed = at(solved, remove, context, 5000);
            expect(removed.clips).toBe(solved.clips);
            expect(removed.removals).toEqual({ 0: { since: 5000, position: 4 } });
            expect(at(removed, remove, context, 6000)).toBe(removed);
            expect(logic.viewFor(removed, 'a', context).removals).toEqual(removed.removals);
            // There is nothing left to remove.
            expect(at(solved, remove, context, 11_000)).toBe(solved);
            // Going somewhere else is still possible.
            expect(at(removed, host({ type: 'seek', id: '0', position: 1 }), context, 6000)).not.toBe(
                removed,
            );
        });

        it('are separate for images and videos', () => {
            const context = contextFor({ question: [image, video] });
            context.game.media = { videoEffects: [...effects] };
            const [ofImage, ofVideo] = context.game.rounds[0]!.question.map((part) =>
                effectsOf(context.game, part),
            );
            expect(ofImage).toEqual([]);
            expect(ofVideo).toEqual(effects);
            expect(effectsOf(context.game, { ...video, effects: [] })).toEqual([]);
        });

        it('can be turned off for a single image, which then has the settings of normal ones', () => {
            const context = contextFor({
                question: [{ ...image, effects: [], playback: { coverBefore: true, coverOnBuzz: false } }],
                answerType,
            });
            context.game.media = {
                effects: [...effects],
                animatedImage: { autoStart: true, coverBefore: false, coverStopped: false },
            };
            expect(play(context)).toMatchObject({ covered: ['0'], clips: {} });
        });
    });

    it('can only go to another position after the solution was revealed', () => {
        const context = contextFor({ question: [video], answerType });
        const seek = host({ type: 'seek', id: '0', position: 4 });
        const open = play(context);
        expect(logic.reduce(open, seek, context)).toBe(open);
        expect(play(context, host({ type: 'endRound' }), seek).clips['0']).toMatchObject({ position: 4 });
    });
});

describe('input', () => {
    const close = host({ type: 'closeAnswering' });
    const solve = host({ type: 'showSolution' });
    const confirm = host({ type: 'confirm' });
    const show = (playerId: string) => host({ type: 'showAnswer', playerId });
    const context = contextFor({ answer: 'New  York' });

    it('marks answers that match the solution', () => {
        const state = play(context, write('a', '  new york '), write('b', 'Newyork'), close, solve);
        expect(state).toMatchObject({ step: 'solution', correct: ['a'] });
        expect(resultOf(state, context)).toBeNull();
    });

    it('lets the host change every mark before confirming', () => {
        const state = play(
            context,
            write('a', 'New York'),
            write('b', 'NYC'),
            close,
            solve,
            host({ type: 'mark', playerId: 'a', correct: false }),
            host({ type: 'mark', playerId: 'b', correct: true }),
            host({ type: 'mark', playerId: 'c', correct: true }), // has not answered, but said it aloud
            confirm,
        );
        expect(resultOf(state, context)).toEqual({ b: 1, c: 1 });
    });

    it('does not accept a second answer, an empty one, or one after closing', () => {
        const state = play(context, write('a', 'first'), write('a', 'second'), close, write('b', 'late'));
        expect(state.answers).toEqual({ a: { text: 'first' } });
        const schema = logic.playerActionSchema;
        expect(schema.safeParse({ type: 'answer', answer: { text: '  ' } }).success).toBe(false);
        expect(schema.safeParse({ type: 'answer', answer: { text: 'x'.repeat(201) } }).success).toBe(false);
        expect(play(context, estimate('a', 5), buzz('a')).answers).toEqual({});
    });

    it('logs in what has been typed when the host closes answering', () => {
        const typed = play(
            context,
            draft('a', 'New'),
            draft('a', 'New York'),
            draft('b', 'x'),
            draft('b', null),
        );
        expect(typed.drafts).toEqual({ a: { text: 'New York' } });
        expect(logic.viewFor(typed, 'a', context)).toMatchObject({
            answered: [],
            ownDraft: { text: 'New York' },
        });
        const closed = logic.reduce(typed, close, context);
        expect(closed).toMatchObject({ step: 'closed', drafts: {}, answers: { a: { text: 'New York' } } });
        expect(closed.answers).not.toHaveProperty('b');
        // The same draft again changes nothing, and neither does one after logging in or closing.
        expect(logic.reduce(typed, draft('a', 'New York'), context)).toBe(typed);
        expect(play(context, write('a', 'final'), draft('a', 'changed')).drafts).toEqual({});
    });

    it('accepts the last typed text shortly after closing, but only once', () => {
        const closed = play(context, write('a', 'done'), draft('b', 'New Yo'), close);
        const complete = logic.reduce(closed, draft('b', 'New York'), context);
        expect(complete.answers).toEqual({ a: { text: 'done' }, b: { text: 'New York' } });
        expect(logic.reduce(complete, draft('b', 'again'), context)).toBe(complete);
        expect(logic.reduce(closed, draft('a', 'changed'), context)).toBe(closed);
        const shown = logic.reduce(closed, show('b'), context);
        expect(logic.reduce(shown, draft('b', 'too late'), context)).toBe(shown);
    });

    it('lets the host free answers, but only as long as answering is open', () => {
        const free = (...playerIds: string[]) => host({ type: 'free', playerIds });
        const state = play(context, write('a', 'one'), write('b', 'two'), free('a'));
        expect(state).toMatchObject({ drafts: { a: { text: 'one' } }, answers: { b: { text: 'two' } } });
        expect(logic.reduce(state, write('a', 'better'), context).answers.a).toEqual({ text: 'better' });
        const closed = logic.reduce(state, close, context);
        expect(logic.reduce(closed, free('a', 'b'), context)).toBe(closed);
    });

    it('reveals answers one by one, and the rest with the solution', () => {
        const closed = play(
            context,
            write('a', 'secret A'),
            write('b', 'secret B'),
            draft('c', 'secret C'),
            close,
        );
        const viewOf = (state: RoundState) => logic.viewFor(state, 'c', context);
        expect(viewOf(closed)).toMatchObject({ answered: ['c', 'a', 'b'], shown: {}, solution: null });
        const one = logic.reduce(closed, show('b'), context);
        expect(viewOf(one).shown).toEqual({ b: { text: 'secret B' } });
        expect(JSON.stringify(viewOf(one))).not.toMatch(/secret A|York/);
        const solved = logic.reduce(one, solve, context);
        expect(Object.keys(viewOf(solved).shown)).toHaveLength(3);
        expect(viewOf(solved)).toMatchObject({ solution: 'New  York', correct: null });
        // Nothing can be revealed while others are still typing.
        expect(play(context, write('a', 'x'), show('a'), solve)).toMatchObject({
            step: 'answering',
            shown: [],
        });
    });

    it('can be reopened until the solution is revealed, and everyone has to log in again', () => {
        const reopen = host({ type: 'reopen' });
        const closed = play(context, write('a', 'one'), draft('b', 'two'), close, show('a'));
        const open = logic.reduce(closed, reopen, context);
        expect(open).toMatchObject({
            step: 'answering',
            drafts: { a: { text: 'one' }, b: { text: 'two' } },
            answers: {},
            awaited: [],
            shown: [],
            timer: null,
        });
        expect(logic.viewFor(open, 'b', context)).toMatchObject({ shown: {}, ownDraft: { text: 'two' } });
        expect(logic.reduce(open, write('a', 'better'), context).answers).toEqual({ a: { text: 'better' } });
        expect(logic.reduce(open, reopen, context)).toBe(open);
        const solved = logic.reduce(closed, solve, context);
        expect(logic.reduce(solved, reopen, context)).toBe(solved);
    });

    it('can be ended without a point, until the solution is revealed', () => {
        const end = host({ type: 'endRound' });
        const state = play(context, write('a', 'New York'), draft('b', 'typed'), end);
        expect(resultOf(state, context)).toEqual({});
        expect(Object.keys(logic.viewFor(state, 'c', context).shown).sort()).toEqual(['a', 'b']);
        const solved = play(context, close, solve);
        expect(logic.reduce(solved, end, context)).toBe(solved);
    });

    it('has a timer that ends together with answering', () => {
        const running = play(context, host({ type: 'startTimer', seconds: 5, autoLogin: true }));
        expect(running).toMatchObject({ step: 'answering', timer: { since: 1000 } });
        expect(logic.reduce(running, close, context).timer).toBeNull();
    });

    it('never shows answers, drafts, suggestions or the solution too early', () => {
        const typing = play(context, write('a', 'secret'), draft('c', 'hidden'));
        const closed = logic.reduce(typing, close, context);
        for (const state of [typing, closed]) {
            const view = logic.viewFor(state, 'b', context);
            expect(view).toMatchObject({ ownAnswer: null, ownDraft: null, solution: null, correct: null });
            expect(JSON.stringify(view)).not.toMatch(/secret|hidden|York/);
        }
        expect(logic.viewFor(typing, 'a', context).ownAnswer).toEqual({ text: 'secret' });
    });

    it('sends views that match their own schema', () => {
        const state = play(context, write('a', 'x'), draft('b', 'y'), close, solve, confirm);
        const view = logic.viewFor(state, 'a', context);
        expect(logic.playerViewSchema.parse(JSON.parse(JSON.stringify(view)))).toEqual(view);
    });
});

describe('estimation', () => {
    const finish = [
        host({ type: 'closeAnswering' }),
        host({ type: 'showSolution' }),
        host({ type: 'confirm' }),
    ];
    const meters = contextFor({
        answerType: { type: 'estimation', unitType: 'length', unit: 'meter' },
        answer: 828,
    });

    it('gives the point to the closest player without asking the host', () => {
        const state = play(
            meters,
            estimate('a', 1, 'kilometer'),
            estimate('b', 800, 'meter'),
            estimate('c', 5, 'centimeter'),
            ...finish,
        );
        expect(resultOf(state, meters)).toEqual({ b: 1 });
        const ranking = rankAnswers(meters.game.rounds[0]!, state.answers);
        expect(ranking.map(({ playerId }) => playerId)).toEqual(['b', 'a', 'c']);
        expect(ranking.map(({ converted }) => converted)).toEqual([null, 1000, 0.05]);
        expect(ranking.map(({ difference }) => difference)).toEqual([-28, 172, -827.95]);
    });

    it('gives the point to all equally close players, also with different units', () => {
        const state = play(
            meters,
            estimate('a', 838, 'meter'),
            estimate('b', 0.818, 'kilometer'),
            estimate('c', 700, 'meter'),
            ...finish,
        );
        expect(resultOf(state, meters)).toEqual({ a: 1, b: 1 });
    });

    it('only lets the host decide if there is no clear winner', () => {
        const [close, solve] = finish as [Event, Event];
        expect(play(meters, estimate('a', 1, 'meter'), close, solve).step).toBe('finished');
        expect(play(meters, close, solve)).toMatchObject({ step: 'solution', correct: [] });
        const tied = play(meters, estimate('a', 838, 'meter'), estimate('b', 818, 'meter'), close, solve);
        expect(tied).toMatchObject({ step: 'solution', correct: ['a', 'b'] });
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
        expect(resultOf(state, context)).toEqual({ a: 1 });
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
        expect(resultOf(play(goals, estimate('a', 170), ...finish), goals)).toEqual({ a: 1 });
        expect(resultOf(play(goals, ...finish), goals)).toEqual({});
    });
});

describe('editing', () => {
    it('copies the defaults into new rounds', () => {
        const game = { ...createGame('Game'), defaults: { answerType: { type: 'input' } as const } };
        expect(createRound(game).answerType).toEqual({ type: 'input' });
        expect(createRound(createGame(''))).toEqual({ question: [], answerType: buzzer(true, true) });
        const filled = { answerType: { type: 'input' } as const, answer: 'Me', answerHint: 'or you' };
        expect(createRound({ ...game, defaults: { ...filled, question: 'Who?' } })).toEqual({
            question: [{ type: 'text', value: 'Who?' }],
            ...filled,
        });
    });

    describe('rounds from media', () => {
        const part = { type: 'image', value: 'renamed.png' } as const;
        const template: RoundTemplate = {
            shortName: '%title%',
            question: 'Is this %title%, or not %title%?',
            answer: '%title%',
            answerHint: '',
            answerType: { type: 'input' },
        };

        it('contain the title of the file', () => {
            expect(createRoundFromMedia(template, 'Mr. $& Smith.PNG', part)).toEqual({
                shortName: 'Mr. $& Smith',
                question: [{ type: 'text', value: 'Is this Mr. $& Smith, or not Mr. $& Smith?' }, part],
                answerType: { type: 'input' },
                answer: 'Mr. $& Smith',
            });
        });

        it('convert it to a number for estimations', () => {
            const estimation = {
                ...template,
                answerType: { type: 'estimation', unitType: 'number' } as const,
            };
            const answerOf = (name: string) => createRoundFromMedia(estimation, name, part).answer;
            expect(answerOf('1990.jpg')).toBe(1990);
            expect(answerOf('1 990.5.jpg')).toBe(1990.5);
            expect(answerOf('Mona Lisa.jpg')).toBeUndefined();
        });
    });

    it('accepts questions that only consist of media', () => {
        const game = createGame('');
        const round = { ...createRound(game), answer: 'Yes' };
        const codes = (question: Round['question']) =>
            findProblems({ ...game, rounds: [{ ...round, question }] }).map(({ code }) => code);
        expect(codes([{ type: 'image', value: 'a.png' }])).toEqual([]);
        expect(codes([{ type: 'text', value: ' ' }])).toEqual(['questionMissing']);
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
            { code: 'questionMissing', roundIndex: 0, field: 'question', unfilled: true },
            { code: 'answerMissing', roundIndex: 0, field: 'answer', unfilled: true },
            { code: 'questionMissing', roundIndex: 1, field: 'question', unfilled: true },
            { code: 'unitMissing', roundIndex: 1, field: 'unit', unfilled: true },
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
