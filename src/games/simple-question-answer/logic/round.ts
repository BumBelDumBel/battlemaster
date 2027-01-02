import { z } from 'zod';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import {
    CLIP_AT_START,
    clipPosition,
    clipsSchema,
    controlClip,
    endClips,
    forwardClip,
    nextClipEnd,
    seekClip,
    stopAllClips,
    type ClipCommand,
    type Clips,
} from '@/domain/media/clips.ts';
import { effectsLength, removalSchema, type Removal } from '@/domain/media/effects.ts';
import { spotSchema } from '@/domain/geo/flat.ts';
import { placeSchema } from '@/domain/geo/targets.ts';
import type { Points } from '@/domain/battle/winCondition.ts';
import { stepsSchema, type Steps } from '@/domain/steps.ts';
import {
    buzzAgainOf,
    isClear,
    isValidAnswer,
    pointsForAnswers,
    pointsForBuzz,
    suggestCorrect,
    type Answers,
} from './judging.ts';
import { cellMediaId, cellMediaOf, finishCells, judgeCells } from './field.ts';
import {
    entriesOf,
    finishTexts,
    judgeTexts,
    MAX_TEXTS,
    partSchema,
    unknownTexts,
    type Part,
    type Verdict,
    type Verdicts,
} from './lists.ts';
import { answerMediaId, effectsOf, mediaRules, startsWithSolution, type MediaRules } from './media.ts';
import { startOrderOf } from './order.ts';
import { hasBuzzer, isCollected, MAX_CELLS, type Game, type Round, type Solution } from './schema.ts';
import { collectsAnswers, resolveSettings, timerSecondsSchema, type TimerSeconds } from './settings.ts';
import {
    canWait,
    createSteps,
    judgeGuess,
    passSteps,
    reduceSteps,
    settleSteps,
    stepAt,
    type StepAction,
} from './stepRounds.ts';

/** The course of a single round, see the chart in docs/spec/simple-question-answer.md. */

export const MAX_ANSWER_LENGTH = 200;

const givenAnswerSchema = z.union([
    /** Also for dates (`2026-12-24`), colors (`#1A2B3C`), `yes` and `no`. */
    z.object({ text: z.string().trim().min(1).max(MAX_ANSWER_LENGTH) }),
    z.object({ value: z.number(), unit: z.string().optional() }),
    /** The positions of the chosen options, in ascending order. */
    z.object({ choices: z.array(z.int().min(0)) }),
    /** All items from the first to the last place, by their position in the correct order. */
    z.object({ order: z.array(z.int().min(0)) }),
    /** Everything that someone could think of, in the order it was typed. */
    z.object({
        texts: z.array(z.string().trim().min(1).max(MAX_ANSWER_LENGTH)).max(MAX_TEXTS),
        /** Still in the field. Only until answering is closed. */
        unfinished: z.string().max(MAX_ANSWER_LENGTH).optional(),
    }),
    /** One text for each cell of a `field`, which can be empty. */
    z.object({ cells: z.array(z.string().max(MAX_ANSWER_LENGTH)).max(MAX_CELLS) }),
    /** A pin on a map. */
    placeSchema,
    /** A pin on a picture. */
    spotSchema,
]);
export type GivenAnswer = z.infer<typeof givenAnswerSchema>;

const timerSchema = z.object({
    /** Time of the host in milliseconds. */
    since: z.number(),
    seconds: timerSecondsSchema,
    /** Whether answering is closed at the end. */
    autoLogin: z.boolean(),
});
export type RunningTimer = z.infer<typeof timerSchema>;

/** A number that someone has said after buzzing, in the unit of the solution. */
const guessSchema = z.object({ playerId: z.string(), value: z.number() });
export type Guess = z.infer<typeof guessSchema>;

/**
 * With a buzzer, a round goes from `answering` to `buzzed` and back, or to `finished`. Otherwise, it goes
 * from `answering` over `closed` (single answers are revealed) and `solution` (points are given) to `finished`.
 * If it is clear who gets points, `solution` is skipped.
 */
const STEPS = ['answering', 'buzzed', 'closed', 'solution', 'finished'] as const;
export type Step = (typeof STEPS)[number];

/** Between the end of a timer and closing answering, so that everyone notices that the time is up. */
const GRACE_MS = 1000;

const endOf = ({ since, seconds }: RunningTimer) => since + seconds * 1000;

/** The complete state, as the host knows it. */
export interface RoundState {
    step: Step;
    /** Nobody can answer until the host starts the timer, or the first hint. */
    isLocked: boolean;
    /** Media files are identified by their position in the question, and those of the answer by `answerMediaId`. */
    clips: Clips;
    /** The images and videos that only the host can see at the moment. */
    covered: readonly string[];
    /** The videos that play on without their effects. */
    removals: Readonly<Record<string, Removal>>;
    /** Counts how often the buzzers have been opened, so that late buzzes can be recognized. */
    opening: number;
    buzzedBy: string | null;
    /** Everyone who has already answered wrongly after buzzing. */
    wrongBuzzes: readonly string[];
    /** Who may not buzz anymore, because of a wrong answer or because the host has decided so. */
    banned: readonly string[];
    /** Those of them who can buzz again after the next step. */
    waiting: readonly string[];
    /** Only for rounds that go on step by step. */
    steps: Steps | null;
    /** In the order they were said. Players see them together with the solution. */
    guesses: readonly Guess[];
    /** What players have typed, but not logged in yet. */
    drafts: Answers;
    answers: Answers;
    /** Whose last typed text may still be on its way, because answering was closed while they were typing. */
    awaited: readonly string[];
    /** Whose answers everyone can see. */
    shown: readonly string[];
    /** The places of an `order`, or the cells of a `field`, that everyone can see the solution of. */
    revealed: readonly number[];
    /** The cell that everyone sees in large. */
    opened: number | null;
    /** The cells of a `field` whose answers everyone can see. Always before their solution is revealed. */
    shownCells: readonly number[];
    /** What the host has decided about single parts of the answers. */
    verdicts: Verdicts;
    /** Who gets the point. A suggestion that can be changed until the round is finished. */
    correct: readonly string[];
    /** The positions of the answers in the list of a `multibuzzer` that have been found. */
    ticked: readonly number[];
    /** All changes of the round points, in the order they have happened. */
    pointChanges: readonly Points[];
    timer: RunningTimer | null;
    /** When the last timer has run out, so that this only happens once. */
    timeUpAt: number | null;
    /** A timer only starts by itself once, unless it belongs to a buzz. */
    hasAutoStarted: boolean;
}

export const playerActionSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('buzz'), opening: z.number() }),
    /** Null if there is nothing (valid) in the field anymore. */
    z.object({ type: z.literal('draft'), answer: givenAnswerSchema.nullable() }),
    z.object({ type: z.literal('answer'), answer: givenAnswerSchema }),
]);
export type PlayerAction = z.infer<typeof playerActionSchema>;

export type HostAction =
    /** Can also tick off an answer of the list. */
    | { type: 'judgeBuzz'; correct: boolean; answerIndex?: number }
    /** What the player has said. The app decides whether it is close enough. */
    | { type: 'guess'; value: number }
    | StepAction
    /** Without any effect on the points. */
    | { type: 'tick'; answerIndex: number; ticked: boolean }
    | { type: 'setBanned'; playerId: string; banned: boolean }
    /** Also lets everyone answer, if they have to wait for it. */
    | { type: 'startTimer'; seconds: TimerSeconds; autoLogin: boolean }
    | { type: 'stopTimer' }
    /** Lets players change their logged in answers again. */
    | { type: 'free'; playerIds: readonly string[] }
    | { type: 'closeAnswering' }
    /** Takes back that answering was closed. Everyone has to log in again. */
    | { type: 'reopen' }
    | { type: 'showAnswer'; playerId: string }
    /** All at once. */
    | { type: 'showAnswers' }
    /**
     * The solution for one place of an `order`. The last one finishes the round. Of a `field`, the solution of a
     * cell, which also gets large.
     */
    | { type: 'reveal'; index: number }
    /** Everyone sees a cell of a `field` in large, at first without any answer. */
    | { type: 'openCell'; index: number }
    /** What everyone has written in the opened cell. */
    | { type: 'showCell' }
    /** All cells of a `field` that are left, without opening them. */
    | { type: 'revealAll' }
    /** Everyone sees the grid again. */
    | { type: 'closeCell' }
    /** About a text that is not in the list, or about one in a cell. Null takes the decision back. */
    | { type: 'judgeText'; key: string; verdict: Verdict | null }
    | { type: 'showSolution' }
    | { type: 'mark'; playerId: string; correct: boolean }
    | { type: 'confirm' }
    | { type: 'endRound' }
    | { type: 'clip'; id: string; command: ClipCommand }
    /** Goes to a position in seconds. Only after the solution was revealed. */
    | { type: 'seek'; id: string; position: number }
    /** Lets the effects of an image or video run out quickly. A video plays on normally meanwhile. Only after the solution was revealed. */
    | { type: 'forward'; id: string }
    /** Only until the solution is revealed. */
    | { type: 'setCovered'; id: string; covered: boolean };

type Context = RoundContext<Game>;

export function roundOf({ game, roundIndex }: Pick<Context, 'game' | 'roundIndex'>): Round {
    const round = game.rounds[roundIndex];
    if (!round) throw new RangeError(`There is no round ${roundIndex}`);
    return round;
}

export const isSolved = ({ step }: RoundState) => step === 'solution' || step === 'finished';

/** The rules of every media file of the question, by its id. */
function allRules(context: Context): [string, MediaRules][] {
    return roundOf(context).question.map((part, index) => [String(index), mediaRules(context.game, part)]);
}

/** How long the effects of an image take. Undefined for everything else. */
function lengthOf(context: Context, id: string): number | undefined {
    const part = roundOf(context).question[Number(id)];
    return part && mediaRules(context.game, part).length;
}

const withRule = (context: Context, rule: Exclude<keyof MediaRules, 'length'>) =>
    allRules(context).flatMap(([id, rules]) => (rules[rule] ? [id] : []));

export function startRound(context: Context): RoundState {
    // Only one clip can play at a time.
    const [started] = withRule(context, 'autoStart');
    const { timer } = resolveSettings(context.game, roundOf(context).answerType);
    const startsTimer = timer.start === 'round';
    const steps = createSteps(context.game, roundOf(context).answerType, context.now);
    return {
        step: 'answering',
        isLocked: timer.start === 'host' || waitsForHint(context, steps),
        clips:
            started === undefined
                ? {}
                : controlClip({}, started, 'play', context.now, lengthOf(context, started)),
        covered: withRule(context, 'coverBefore').filter((id) => id !== started),
        removals: {},
        opening: 1,
        buzzedBy: null,
        wrongBuzzes: [],
        banned: [],
        waiting: [],
        steps,
        guesses: [],
        drafts: withStartAnswers({}, context),
        answers: {},
        awaited: [],
        shown: [],
        revealed: [],
        opened: null,
        shownCells: [],
        verdicts: {},
        correct: [],
        ticked: [],
        pointChanges: [],
        timer: startsTimer
            ? {
                  since: context.now,
                  seconds: timer.seconds,
                  autoLogin: 'autoLogin' in timer ? timer.autoLogin : true,
              }
            : null,
        timeUpAt: null,
        hasAutoStarted: startsTimer,
    };
}

/** Not even the first hint is visible before the host wants it. */
const waitsForHint = (context: Context, steps: Steps | null) =>
    roundOf(context).answerType.type === 'hints' && steps?.hasStarted === false;

/** The order at the start also counts as an answer, so everyone has one from the beginning. */
function withStartAnswers(answers: Answers, context: Context): Answers {
    const { answerType } = roundOf(context);
    if (answerType.type !== 'order') return answers;
    const start = { order: startOrderOf(answerType) };
    return { ...Object.fromEntries(context.players.map(({ id }) => [id, start])), ...answers };
}

function without<T>(record: Readonly<Record<string, T>>, ids: readonly string[]): Record<string, T> {
    return Object.fromEntries(Object.entries(record).filter(([id]) => !ids.includes(id)));
}

export function isSameAnswer(a: GivenAnswer | null, b: GivenAnswer | null): boolean {
    if (a === null || b === null) return a === b;
    if ('text' in a) return 'text' in b && a.text === b.text;
    if ('choices' in a) return 'choices' in b && a.choices.join() === b.choices.join();
    if ('order' in a) return 'order' in b && a.order.join() === b.order.join();
    if ('texts' in a) {
        const { texts, unfinished = '' } = a;
        return 'texts' in b && texts.join('\n') === b.texts.join('\n') && unfinished === (b.unfinished ?? '');
    }
    if ('cells' in a) return 'cells' in b && a.cells.join('\n') === b.cells.join('\n');
    if ('lat' in a) return 'lat' in b && a.lat === b.lat && a.lng === b.lng;
    if ('x' in a) return 'x' in b && a.x === b.x && a.y === b.y;
    return 'value' in b && a.value === b.value && a.unit === b.unit;
}

function reducePlayer(
    state: RoundState,
    playerId: string,
    action: PlayerAction,
    context: Context,
): RoundState {
    const round = roundOf(context);
    if (state.step === 'closed') return receiveLastDraft(state, playerId, action, context);
    if (state.step !== 'answering') return state;

    if (action.type === 'buzz') {
        const { timer } = resolveSettings(context.game, round.answerType);
        if (
            !hasBuzzer(round.answerType) ||
            state.isLocked ||
            action.opening !== state.opening ||
            state.banned.includes(playerId)
        ) {
            return state;
        }
        const playsOn = allRules(context).flatMap(([id, { stopOnBuzz }]) => (stopOnBuzz ? [] : [id]));
        const stopped = withClips(state, stopAllClips(state.clips, context.now, playsOn), context);
        return {
            ...stopped,
            step: 'buzzed',
            buzzedBy: playerId,
            covered: [...new Set([...stopped.covered, ...withRule(context, 'coverOnBuzz')])],
            timer:
                timer.start === 'buzz'
                    ? { since: context.now, seconds: timer.seconds, autoLogin: false }
                    : null,
        };
    }

    const { answer } = action;
    if (state.isLocked || state.answers[playerId] || (answer && !isValidAnswer(round, answer))) return state;
    if (action.type === 'answer') {
        const finished = finishAnswer(action.answer, context);
        // With such a timer, whatever is there at the end counts.
        if (!finished || collectsAnswers(resolveSettings(context.game, round.answerType).timer)) return state;
        const answered = {
            ...state,
            drafts: without(state.drafts, [playerId]),
            answers: { ...state.answers, [playerId]: finished },
        };
        return updateTimer(answered, context);
    }
    if (isSameAnswer(state.drafts[playerId] ?? null, answer)) return state;
    // There is always an order.
    if (!answer && round.answerType.type === 'order') return state;
    const others = without(state.drafts, [playerId]);
    return { ...state, drafts: answer ? { ...others, [playerId]: answer } : others };
}

/** What is left of an answer as soon as it cannot be changed anymore. Null if nothing is. */
function finishAnswer(answer: GivenAnswer, context: Context): GivenAnswer | null {
    const { type, points } = resolveSettings(context.game, roundOf(context).answerType);
    if (type === 'nameMany' && 'texts' in answer) return finishTexts(answer, points);
    return 'cells' in answer ? finishCells(answer.cells) : answer;
}

function finishAnswers(answers: Answers, context: Context): Answers {
    return Object.fromEntries(
        Object.entries(answers).flatMap(([id, answer]) => {
            const finished = finishAnswer(answer, context);
            return finished ? [[id, finished]] : [];
        }),
    );
}

/** Messages take some time, but whatever was in the field when it was closed should count. Only once. */
function receiveLastDraft(
    state: RoundState,
    playerId: string,
    action: PlayerAction,
    context: Context,
): RoundState {
    const isPossible =
        action.type === 'draft' && state.awaited.includes(playerId) && !state.shown.includes(playerId);
    if (!isPossible || (action.answer && !isValidAnswer(roundOf(context), action.answer))) return state;
    const answer = action.answer && finishAnswer(action.answer, context);
    const others = without(state.answers, [playerId]);
    return {
        ...state,
        awaited: state.awaited.filter((id) => id !== playerId),
        answers: answer ? { ...others, [playerId]: answer } : others,
    };
}

/** After someone has logged in or disconnected: starts the timer, or removes one that nobody needs. */
function updateTimer(state: RoundState, context: Context): RoundState {
    const { timer } = resolveSettings(context.game, roundOf(context).answerType);
    const hasAnswers = Object.keys(state.answers).length > 0;
    if (state.step !== 'answering' || !hasAnswers) return state;
    // Those of a buzzer belong to a buzz.
    if (hasBuzzer(roundOf(context).answerType)) return state;

    const missing = context.players.filter(({ id, connected }) => connected && !state.answers[id]).length;
    if (missing === 0) {
        // It is about to close answering, which must not be stopped by the last player.
        const isClosing = state.timer?.autoLogin && context.now >= endOf(state.timer);
        return state.timer && !isClosing ? { ...state, timer: null } : state;
    }
    if (!('autoLogin' in timer)) return state;
    const { start, seconds, autoLogin } = timer;
    const isTime = start === 'first' || (start === 'last' && missing === 1);
    if (!isTime || state.timer || state.hasAutoStarted) return state;
    return { ...state, hasAutoStarted: true, timer: { since: context.now, seconds, autoLogin } };
}

/** When the timer closes answering, or null if it does not. */
function closingAt({ step, timer }: RoundState): number | null {
    return step === 'answering' && timer?.autoLogin ? endOf(timer) + GRACE_MS : null;
}

/** When the timer runs out, or null if this has already happened. */
function timeUpOf({ timer, timeUpAt }: RoundState): number | null {
    return timer && endOf(timer) !== timeUpAt ? endOf(timer) : null;
}

/** When a timer runs out, answering is closed, the effects of an image are over, or the next step comes. */
export function nextEventAt(state: RoundState): number | null {
    const times = [timeUpOf(state), closingAt(state), nextClipEnd(state.clips), stepAt(state)].filter(
        (time) => time !== null,
    );
    return times.length > 0 ? Math.min(...times) : null;
}

function reduceSystem(before: RoundState, context: Context): RoundState {
    const timeUpAt = timeUpOf(before);
    const isTimeUp = timeUpAt !== null && context.now >= timeUpAt;
    const timed = isTimeUp ? { ...before, timeUpAt } : before;
    const state = passSteps(withClips(timed, endClips(timed.clips, context.now), context), context.now);
    const closesAt = closingAt(state);
    if (closesAt !== null && context.now >= closesAt) return closeAnswering(state, context);
    return updateTimer(state, context);
}

function closeAnswering(state: RoundState, context: Context): RoundState {
    // Images would get clearer while the answers are being revealed. Everything else plays on.
    const others = allRules(context).flatMap(([id, { length }]) => (length === undefined ? [id] : []));
    const stopped = withClips(state, stopAllClips(state.clips, context.now, others), context);
    return {
        ...close(stopped, 'closed', context),
        awaited: context.players.map(({ id }) => id).filter((id) => !state.answers[id]),
    };
}

function withPoints(state: RoundState, points: Points | null): RoundState {
    return points ? { ...state, pointChanges: [...state.pointChanges, points] } : state;
}

/** Gives the points of a round without a buzzer. */
function finish(state: RoundState, context: Context): RoundState {
    const { game, players } = context;
    const points = pointsForAnswers(
        game,
        roundOf(context),
        state.answers,
        state.correct,
        players.length,
        state.verdicts,
    );
    return withPoints({ ...state, step: 'finished' }, points);
}

function setTicked(state: RoundState, round: Round, index: number, isTicked: boolean): RoundState {
    const exists = Array.isArray(round.answer) && round.answer[index] !== undefined;
    if (!exists || state.ticked.includes(index) === isTicked) return state;
    const others = state.ticked.filter((other) => other !== index);
    return { ...state, ticked: isTicked ? [...others, index] : others };
}

/** Nobody can answer anymore. Whatever has been typed until now counts. */
function close(state: RoundState, step: Step, context: Context): RoundState {
    const given = finishAnswers({ ...state.drafts, ...state.answers }, context);
    const answers = withStartAnswers(given, context);
    return { ...state, step, isLocked: false, drafts: {}, answers, timer: null };
}

/** Also gives the points, if it is clear who gets them. */
function showSolution(state: RoundState, context: Context): RoundState {
    const round = roundOf(context);
    const correct = suggestCorrect(context.game, round, state.answers, state.verdicts);
    const solved = { ...openCell(state, null, context), shown: Object.keys(state.answers), correct };
    return isClear(context.game, round, correct, state.answers)
        ? finish(solved, context)
        : { ...solved, step: 'solution' };
}

/** Ends the turn of whoever has buzzed. What follows depends on the answer type. */
function judgeBuzz(
    state: RoundState,
    isCorrect: boolean,
    context: Context,
    answerIndex?: number,
): RoundState {
    const round = roundOf(context);
    const { answerType } = round;
    const { buzzedBy } = state;
    if (state.step !== 'buzzed' || buzzedBy === null || !hasBuzzer(answerType)) return state;
    const playerIds = context.players.map(({ id }) => id);
    const points = pointsForBuzz(
        context.game,
        round,
        buzzedBy,
        isCorrect,
        playerIds,
        context.roundPoints,
        state.steps,
    );
    const judged = withPoints({ ...state, timer: null }, points);
    const open = { ...judged, step: 'answering', buzzedBy: null, opening: state.opening + 1 } as const;

    if (answerType.type === 'multibuzzer') {
        if (!isCorrect) return { ...open, wrongBuzzes: [buzzedBy] };
        const next = { ...open, wrongBuzzes: [], correct: [...new Set([...state.correct, buzzedBy])] };
        return answerIndex === undefined ? next : setTicked(next, round, answerIndex, true);
    }
    if (isCorrect) return { ...judged, step: 'finished', correct: [buzzedBy] };
    // A ban by the host in the meantime is more important than the wrong answer.
    const isBanned = state.banned.includes(buzzedBy);
    const wrongBuzzes = isBanned ? state.wrongBuzzes : [...new Set([...state.wrongBuzzes, buzzedBy])];
    const buzzAgain = buzzAgainOf(answerType);
    if (buzzAgain === 'endRound') return { ...judged, step: 'finished', wrongBuzzes };
    if (buzzAgain === 'now' || isBanned) return { ...open, wrongBuzzes };
    return {
        ...open,
        wrongBuzzes,
        banned: [...state.banned, buzzedBy],
        waiting: buzzAgain === 'nextStep' && canWait(state) ? [...state.waiting, buzzedBy] : state.waiting,
    };
}

function reduceHost(state: RoundState, action: HostAction, context: Context): RoundState {
    const round = roundOf(context);
    const { answerType } = round;
    const { step } = state;
    const isBuzzer = hasBuzzer(answerType);
    switch (action.type) {
        case 'clip':
            // The answer must not be given away.
            if (!isSolved(state) && isAnswerMedia(round, action.id, state.revealed)) return state;
            return withClips(
                action.command === 'play' || action.command === 'restart'
                    ? setCovered(state, action.id, false)
                    : state,
                controlClip(
                    state.clips,
                    action.id,
                    action.command,
                    context.now,
                    lengthOf(context, action.id),
                ),
                context,
            );

        case 'seek':
            return canSeek(state, round, action.id) && lengthOf(context, action.id) === undefined
                ? { ...state, clips: seekClip(state.clips, action.id, action.position, context.now) }
                : state;

        case 'forward': {
            const length = lengthOf(context, action.id);
            if (length === undefined) return removeEffects(state, action.id, context);
            return isSolved(state)
                ? { ...state, clips: forwardClip(state.clips, action.id, length, context.now) }
                : state;
        }

        case 'setCovered': {
            const type = round.question[Number(action.id)]?.type;
            return !isSolved(state) && (type === 'image' || type === 'video')
                ? setCovered(state, action.id, action.covered)
                : state;
        }

        case 'judgeBuzz':
            // Nobody is close enough without a number.
            return answerType.type === 'tolerance' && action.correct
                ? state
                : judgeBuzz(state, action.correct, context, action.answerIndex);

        case 'guess': {
            const { buzzedBy } = state;
            const isCorrect = judgeGuess(round, state.steps, action.value);
            if (step !== 'buzzed' || buzzedBy === null || isCorrect === null) return state;
            const guesses = [...state.guesses, { playerId: buzzedBy, value: action.value }];
            return judgeBuzz({ ...state, guesses }, isCorrect, context);
        }

        case 'startSteps':
        case 'nextStep':
        case 'setAutoSteps':
            return reduceSteps(state, action, context.now);

        case 'tick':
            return answerType.type === 'multibuzzer' && step !== 'finished'
                ? setTicked(state, round, action.answerIndex, action.ticked)
                : state;

        case 'setBanned': {
            const { playerId, banned } = action;
            const isPossible = isBuzzer && (step === 'answering' || step === 'buzzed');
            if (!isPossible || state.banned.includes(playerId) === banned) return state;
            const withoutPlayer = (ids: readonly string[]) => ids.filter((id) => id !== playerId);
            return {
                ...state,
                banned: banned ? [...state.banned, playerId] : withoutPlayer(state.banned),
                // From now on, only the decision of the host counts.
                waiting: withoutPlayer(state.waiting),
                wrongBuzzes: withoutPlayer(state.wrongBuzzes),
            };
        }

        case 'startTimer':
            return step === (isBuzzer ? 'buzzed' : 'answering')
                ? {
                      ...state,
                      isLocked: false,
                      timer: {
                          since: context.now,
                          seconds: action.seconds,
                          // If everyone types until the end, there is nothing to log in.
                          autoLogin: !isBuzzer && (action.autoLogin || isCollected(answerType)),
                      },
                  }
                : state;

        case 'stopTimer':
            return state.timer ? { ...state, timer: null } : state;

        case 'free': {
            const freed = Object.entries(state.answers).filter(([id]) => action.playerIds.includes(id));
            if (step !== 'answering' || freed.length === 0) return state;
            return {
                ...state,
                drafts: { ...state.drafts, ...Object.fromEntries(freed) },
                answers: without(state.answers, action.playerIds),
            };
        }

        case 'closeAnswering':
            return step !== 'answering' || isBuzzer ? state : closeAnswering(state, context);

        case 'reopen':
            // Nobody may answer again after seeing a part of the solution.
            return step === 'closed' && state.revealed.length === 0
                ? {
                      ...openCell(state, null, context),
                      step: 'answering',
                      drafts: state.answers,
                      answers: {},
                      awaited: [],
                      shown: [],
                      shownCells: [],
                  }
                : state;

        case 'showAnswer': {
            const { playerId } = action;
            const isPossible =
                step === 'closed' && state.answers[playerId] && !state.shown.includes(playerId);
            return isPossible ? { ...state, shown: [...state.shown, playerId] } : state;
        }

        case 'showAnswers': {
            const shown = Object.keys(state.answers);
            return step === 'closed' && shown.length > state.shown.length ? { ...state, shown } : state;
        }

        case 'reveal': {
            const { index } = action;
            if (answerType.type === 'field') return revealCell(state, index, context);
            const isPossible =
                step === 'closed' &&
                answerType.type === 'order' &&
                answerType.items[index] !== undefined &&
                !state.revealed.includes(index);
            if (!isPossible) return state;
            const revealed = [...state.revealed, index];
            const next = { ...state, revealed, shown: Object.keys(state.answers) };
            return revealed.length === answerType.items.length ? showSolution(next, context) : next;
        }

        case 'revealAll': {
            if (step !== 'closed' || answerType.type !== 'field') return state;
            const all = answerType.cells.map((_, index) => index);
            return { ...openCell(state, null, context), shownCells: all, revealed: all };
        }

        case 'openCell': {
            const isPossible = step === 'closed' && answerType.type === 'field';
            return isPossible && answerType.cells[action.index]
                ? openCell(state, action.index, context)
                : state;
        }

        case 'showCell':
            return step === 'closed' && state.opened !== null ? showCell(state, state.opened) : state;

        case 'closeCell':
            return openCell(state, null, context);

        case 'judgeText': {
            const { key, verdict } = action;
            if (step !== 'closed' || !isCollected(answerType)) return state;
            // A cell only has a single solution.
            if (answerType.type === 'field' && typeof verdict === 'number') return state;
            const others = without(state.verdicts, [key]);
            return { ...state, verdicts: verdict === null ? others : { ...others, [key]: verdict } };
        }

        case 'showSolution':
            return step === 'closed' && !needsVerdicts(state, context) && !hasHiddenCells(state, context)
                ? showSolution(state, context)
                : state;

        case 'mark': {
            const { playerId, correct } = action;
            const isPossible = step === 'solution' && context.players.some(({ id }) => id === playerId);
            if (!isPossible || state.correct.includes(playerId) === correct) return state;
            const others = state.correct.filter((id) => id !== playerId);
            return { ...state, correct: correct ? [...others, playerId] : others };
        }

        case 'confirm':
            return step === 'solution' ? finish(state, context) : state;

        case 'endRound': {
            if (step === 'solution' || step === 'finished') return state;
            const closed = close(openCell(state, null, context), 'finished', context);
            return { ...closed, shown: Object.keys(closed.answers) };
        }
    }
}

/** Only of a video. The length of an image is that of its effects, so it simply ends. */
function removeEffects(state: RoundState, id: string, context: Context): RoundState {
    const part = roundOf(context).question[Number(id)];
    if (!isSolved(state) || part?.type !== 'video' || state.removals[id]) return state;
    const position = clipPosition(state.clips[id] ?? CLIP_AT_START, context.now);
    if (position >= effectsLength(effectsOf(context.game, part))) return state;
    return { ...state, removals: { ...state.removals, [id]: { since: context.now, position } } };
}

/** Everyone sees the cell in large, together with the media of its solution. Null shows the grid. */
function openCell(state: RoundState, cell: number | null, context: Context): RoundState {
    if (state.opened === cell) return state;
    const media = cellMediaOf(roundOf(context).answerType).map(({ id }) => id);
    const others = Object.keys(state.clips).filter((id) => !media.includes(id));
    // Nobody sees them anymore.
    const stopped = withClips(state, stopAllClips(state.clips, context.now, others), context);
    return { ...stopped, opened: cell };
}

function showCell(state: RoundState, index: number): RoundState {
    const { shownCells } = state;
    return shownCells.includes(index) ? state : { ...state, shownCells: [...shownCells, index] };
}

/** Its media only start by themselves for the first time. */
function revealCell(state: RoundState, index: number, context: Context): RoundState {
    const { answerType } = roundOf(context);
    const cell = answerType.type === 'field' ? answerType.cells[index] : undefined;
    if (state.step !== 'closed' || !cell) return state;
    const opened = showCell(openCell(state, index, context), index);
    if (state.revealed.includes(index)) return opened;
    const started = cell.answerMedia?.findIndex(startsWithSolution) ?? -1;
    return {
        ...opened,
        revealed: [...state.revealed, index],
        clips:
            started < 0
                ? opened.clips
                : controlClip(opened.clips, cellMediaId(index, started), 'play', context.now),
    };
}

/** A field ends as soon as all cells are revealed and the host has nothing to correct anymore. */
function hasHiddenCells({ revealed }: RoundState, context: Context): boolean {
    const { answerType } = roundOf(context);
    return answerType.type === 'field' && revealed.length < answerType.cells.length;
}

/** If a single wrong answer takes all points, nothing should be wrong only because it was forgotten. */
export function needsVerdicts(state: RoundState, context: Pick<Context, 'game' | 'roundIndex'>): boolean {
    const { answer, answerType } = roundOf(context);
    const { type, points } = resolveSettings(context.game, answerType);
    return (
        type === 'nameMany' &&
        points.strategy === 'risky' &&
        unknownTexts(entriesOf(answer), state.answers).some(({ key }) => state.verdicts[key] === undefined)
    );
}

/** How many answers someone has given so far, which everyone can see. */
export function countGiven(answer: GivenAnswer | undefined): number {
    if (!answer) return 0;
    if ('cells' in answer) return answer.cells.filter((text) => text.trim() !== '').length;
    return 'texts' in answer ? answer.texts.length : 0;
}

/** What the single parts of an answer are worth. Empty for everything that is right or wrong as a whole. */
export function partsOf(
    { answer: solution, answerType }: Round,
    answer: GivenAnswer,
    { step, verdicts }: Pick<RoundState, 'step' | 'verdicts'>,
): Part[] {
    if ('cells' in answer) {
        return answerType.type === 'field' ? judgeCells(answerType, answer.cells, verdicts) : [];
    }
    if (!('texts' in answer)) return [];
    const isOver = step === 'solution' || step === 'finished';
    return judgeTexts(entriesOf(solution), answer.texts, verdicts, isOver ? 'wrong' : 'open');
}

function setCovered(state: RoundState, id: string, isCovered: boolean): RoundState {
    if (state.covered.includes(id) === isCovered) return state;
    const others = state.covered.filter((other) => other !== id);
    return { ...state, covered: isCovered ? [...others, id] : others };
}

/** Clips that have stopped might get covered, except for images that are already clear. */
function withClips(state: RoundState, clips: Clips, context: Context): RoundState {
    if (clips === state.clips) return state;
    const stopped = withRule(context, 'coverStopped').filter(
        (id) =>
            state.clips[id]?.playing &&
            !clips[id]?.playing &&
            !(clips[id]?.ended && lengthOf(context, id) !== undefined),
    );
    return stopped.reduce((current, id) => setCovered(current, id, true), { ...state, clips });
}

export function reduce(
    state: RoundState,
    event: GameEvent<PlayerAction, HostAction>,
    context: Context,
): RoundState {
    const next = settleSteps(state, reduceEvent(state, event, context), context.now);
    if (isSolved(state) || !isSolved(next)) return withoutCovers(next);
    return withoutCovers(startAnswerMedia(next, context));
}

/** Whether it still has to be hidden before the solution. */
const isAnswerMedia = (
    { answerMedia = [], answerType }: Round,
    id: string,
    revealed: readonly number[],
): boolean =>
    answerMedia.some((_, index) => answerMediaId(index) === id) ||
    cellMediaOf(answerType).some((media) => media.id === id && !revealed.includes(media.cell));

/** A part of the question could be important, so this is only possible afterwards. */
const canSeek = (state: RoundState, { answerType }: Round, id: string): boolean =>
    isSolved(state) ||
    cellMediaOf(answerType).some((media) => media.id === id && state.revealed.includes(media.cell));

/** Only the first one, as only one can play at a time. Then, it also stops whatever was still playing. */
function startAnswerMedia(state: RoundState, context: Context): RoundState {
    const index = roundOf(context).answerMedia?.findIndex(startsWithSolution) ?? -1;
    if (index < 0) return state;
    return { ...state, clips: controlClip(state.clips, answerMediaId(index), 'play', context.now) };
}

/** As soon as the solution is revealed, there is nothing to hide anymore. */
function withoutCovers(next: RoundState): RoundState {
    return isSolved(next) && next.covered.length > 0 ? { ...next, covered: [] } : next;
}

function reduceEvent(
    state: RoundState,
    event: GameEvent<PlayerAction, HostAction>,
    context: Context,
): RoundState {
    switch (event.from) {
        case 'player':
            return reducePlayer(state, event.playerId, event.action, context);
        case 'host':
            return reduceHost(state, event.action, context);
        case 'system':
            return reduceSystem(state, context);
    }
}

export function isFinished({ step }: RoundState): boolean {
    return step === 'finished';
}

/** What a round has given to each player in total. */
export function totalPoints({ pointChanges }: Pick<RoundState, 'pointChanges'>): Record<string, number> {
    const total: Record<string, number> = {};
    for (const [id, value] of pointChanges.flatMap((points) => Object.entries(points))) {
        total[id] = (total[id] ?? 0) + value;
    }
    return total;
}

// ---- What players see ----

const solutionSchema = z.union([z.string(), z.number(), z.array(z.string())]);

export const playerViewSchema = z.object({
    step: z.enum(STEPS),
    /** Nobody can answer yet. */
    isLocked: z.boolean(),
    clips: clipsSchema,
    /** Images and videos that must not be shown. */
    covered: z.array(z.string()),
    /** The videos whose effects were removed. */
    removals: z.record(z.string(), removalSchema),
    opening: z.number(),
    buzzedBy: z.string().nullable(),
    wrongBuzzes: z.array(z.string()),
    banned: z.array(z.string()),
    /** Those of them who can buzz again after the next step. */
    waiting: z.array(z.string()),
    steps: stepsSchema.nullable(),
    /** Empty until the solution is revealed. */
    guesses: z.array(guessSchema),
    timer: timerSchema.nullable(),
    /** The positions of the answers in the list that have been found. */
    ticked: z.array(z.number()),
    /** Who has logged in an answer. */
    answered: z.array(z.string()),
    ownAnswer: givenAnswerSchema.nullable(),
    /** Typed, but not logged in. Brings the text back after reloading the page. */
    ownDraft: givenAnswerSchema.nullable(),
    /** The answers that have been revealed. */
    shown: z.record(z.string(), givenAnswerSchema),
    /** How many answers everyone has given, if there can be several. */
    counts: z.record(z.string(), z.number()),
    /** For the revealed answers that consist of several parts, what each of them is worth. */
    parts: z.record(z.string(), z.array(partSchema)),
    /** The places of an `order`, or the cells of a `field`, that the solution is shown for. */
    revealed: z.array(z.number()),
    /** The cell that everyone sees in large. */
    opened: z.number().nullable(),
    /** The cells of a `field` whose answers everyone can see. */
    shownCells: z.array(z.number()),
    /** Null until it is revealed. */
    solution: solutionSchema.nullable(),
    /** Who gets the point. Null until the round is finished. */
    correct: z.array(z.string()).nullable(),
    /** What everyone has got or lost in this round. Null until the round is finished. */
    points: z.record(z.string(), z.number()).nullable(),
});
export type PlayerView = z.infer<typeof playerViewSchema>;

/**
 * Empty for a multiple choice question, an order, a field, a map and a picture. All of them are known from the
 * file, and an outline would be too large to send it with every change.
 */
function solutionOf(context: Context): z.infer<typeof solutionSchema> {
    const { answer = '' } = roundOf(context);
    return typeof answer === 'object' && !Array.isArray(answer) ? '' : answer;
}

/** What players see as the solution. The one of the host counts, unless it is not sent. */
export function revealedSolution(
    { answer, answerType }: Round,
    { solution }: Pick<PlayerView, 'solution'>,
): Solution | null {
    const isKnown = answerType.type === 'map' || answerType.type === 'imagePin';
    return solution !== null && isKnown ? (answer ?? '') : solution;
}

/** Only the texts in the given cells. */
function onlyCells(answer: GivenAnswer, visible: readonly number[]): GivenAnswer {
    return 'cells' in answer
        ? { cells: answer.cells.map((text, index) => (visible.includes(index) ? text : '')) }
        : answer;
}

/** What everyone can see of the answers. Of a field, these are only the texts in some cells. */
function shownAnswers(state: RoundState, { answerType }: Round): [string, GivenAnswer][] {
    const { answers, shownCells } = state;
    if (answerType.type !== 'field' || isSolved(state)) {
        return Object.entries(answers).filter(([id]) => state.shown.includes(id));
    }
    if (shownCells.length === 0) return [];
    return Object.entries(answers).map(([id, answer]) => [id, onlyCells(answer, shownCells)]);
}

/** What the visible answers are worth. An answer in a cell says nothing before its solution is revealed. */
function shownParts(
    shown: readonly [string, GivenAnswer][],
    state: RoundState,
    round: Round,
): PlayerView['parts'] {
    const isField = round.answerType.type === 'field' && !isSolved(state);
    if (!isCollected(round.answerType) || (isField && state.revealed.length === 0)) return {};
    return Object.fromEntries(
        shown.map(([id, answer]) => [
            id,
            partsOf(round, isField ? onlyCells(answer, state.revealed) : answer, state),
        ]),
    );
}

export function viewFor(state: RoundState, playerId: string, context: Context): PlayerView {
    const { step, answers } = state;
    const isOver = isFinished(state);
    const round = roundOf(context);
    const shown = shownAnswers(state, round);
    const hasParts = isCollected(round.answerType);
    return {
        step,
        isLocked: state.isLocked,
        clips: state.clips,
        covered: [...state.covered],
        removals: state.removals,
        opening: state.opening,
        buzzedBy: state.buzzedBy,
        wrongBuzzes: [...state.wrongBuzzes],
        banned: [...state.banned],
        waiting: [...state.waiting],
        steps: state.steps,
        guesses: isOver ? [...state.guesses] : [],
        timer: state.timer,
        ticked: [...state.ticked],
        answered: Object.keys(answers),
        ownAnswer: answers[playerId] ?? null,
        ownDraft: state.drafts[playerId] ?? null,
        shown: Object.fromEntries(shown),
        counts: hasParts
            ? Object.fromEntries(
                  context.players.map(({ id }) => [id, countGiven(answers[id] ?? state.drafts[id])]),
              )
            : {},
        parts: shownParts(shown, state, round),
        revealed: [...state.revealed],
        opened: state.opened,
        shownCells: [...state.shownCells],
        solution: isOver || step === 'solution' ? solutionOf(context) : null,
        correct: isOver ? [...state.correct] : null,
        points: isOver ? totalPoints(state) : null,
    };
}
