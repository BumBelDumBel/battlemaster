import { z } from 'zod';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import {
    clipsSchema,
    controlClip,
    stopAllClips,
    type ClipCommand,
    type Clips,
} from '@/domain/media/clips.ts';
import {
    convert,
    distance,
    isSameDistance,
    isUnitOf,
    isMeasured,
    type Quantity,
} from '@/domain/numbers/units.ts';
import type { Game, Round } from './schema.ts';

/** The course of a single round, see the chart in docs/spec/simple-question-answer.md. */

export const MAX_ANSWER_LENGTH = 200;

const givenAnswerSchema = z.union([
    z.object({ text: z.string().trim().min(1).max(MAX_ANSWER_LENGTH) }),
    z.object({ value: z.number(), unit: z.string().optional() }),
]);
export type GivenAnswer = z.infer<typeof givenAnswerSchema>;

/**
 * With a buzzer, a round goes from `answering` to `buzzed` and back, or to `finished`. Otherwise, it goes
 * from `answering` over `closed` (single answers are revealed) and `solution` (points are given) to `finished`.
 * An estimation with a clear winner skips `solution`.
 */
const STEPS = ['answering', 'buzzed', 'closed', 'solution', 'finished'] as const;
export type Step = (typeof STEPS)[number];

type Answers = Readonly<Record<string, GivenAnswer>>;

/** The complete state, as the host knows it. */
export interface RoundState {
    step: Step;
    clips: Clips;
    /** Counts how often the buzzers have been opened, so that late buzzes can be recognized. */
    opening: number;
    buzzedBy: string | null;
    /** Everyone who has already answered wrongly after buzzing. */
    wrongBuzzes: readonly string[];
    /** Who may not buzz anymore, because of a wrong answer or because the host has decided so. */
    banned: readonly string[];
    /** What players have typed, but not logged in yet. */
    drafts: Answers;
    answers: Answers;
    /** Whose last typed text may still be on its way, because answering was closed while they were typing. */
    awaited: readonly string[];
    /** Whose answers everyone can see. */
    shown: readonly string[];
    /** Who gets the point. A suggestion that can be changed until the round is finished. */
    correct: readonly string[];
    /** Time of the host in milliseconds when the timer was started. */
    timerSince: number | null;
}

export const playerActionSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('buzz'), opening: z.number() }),
    /** Null if there is nothing (valid) in the field anymore. */
    z.object({ type: z.literal('draft'), answer: givenAnswerSchema.nullable() }),
    z.object({ type: z.literal('answer'), answer: givenAnswerSchema }),
]);
export type PlayerAction = z.infer<typeof playerActionSchema>;

export type HostAction =
    | { type: 'judgeBuzz'; correct: boolean }
    | { type: 'setBanned'; playerId: string; banned: boolean }
    | { type: 'startTimer' }
    /** Lets players change their logged in answers again. */
    | { type: 'free'; playerIds: readonly string[] }
    | { type: 'closeAnswering' }
    | { type: 'showAnswer'; playerId: string }
    | { type: 'showSolution' }
    | { type: 'mark'; playerId: string; correct: boolean }
    | { type: 'confirm' }
    | { type: 'endRound' }
    | { type: 'clip'; id: string; command: ClipCommand };

type Context = RoundContext<Game>;

export function roundOf({ game, roundIndex }: Context): Round {
    const round = game.rounds[roundIndex];
    if (!round) throw new RangeError(`There is no round ${roundIndex}`);
    return round;
}

export function startRound(): RoundState {
    return {
        step: 'answering',
        clips: {},
        opening: 1,
        buzzedBy: null,
        wrongBuzzes: [],
        banned: [],
        drafts: {},
        answers: {},
        awaited: [],
        shown: [],
        correct: [],
        timerSince: null,
    };
}

function without<T>(record: Readonly<Record<string, T>>, ids: readonly string[]): Record<string, T> {
    return Object.fromEntries(Object.entries(record).filter(([id]) => !ids.includes(id)));
}

export function isSameAnswer(a: GivenAnswer | null, b: GivenAnswer | null): boolean {
    if (a === null || b === null) return a === b;
    if ('text' in a) return 'text' in b && a.text === b.text;
    return 'value' in b && a.value === b.value && a.unit === b.unit;
}

function reducePlayer(
    state: RoundState,
    playerId: string,
    action: PlayerAction,
    context: Context,
): RoundState {
    const round = roundOf(context);
    if (state.step === 'closed') return receiveLastDraft(state, playerId, action, round);
    if (state.step !== 'answering') return state;

    if (action.type === 'buzz') {
        const { answerType } = round;
        if (
            answerType.type !== 'buzzer' ||
            action.opening !== state.opening ||
            state.banned.includes(playerId)
        ) {
            return state;
        }
        return {
            ...state,
            step: 'buzzed',
            buzzedBy: playerId,
            clips: stopAllClips(state.clips, context.now),
            timerSince: answerType.autoStartTimer ? context.now : null,
        };
    }

    const { answer } = action;
    if (state.answers[playerId] || (answer && !isValidAnswer(round, answer))) return state;
    if (action.type === 'answer') {
        return {
            ...state,
            drafts: without(state.drafts, [playerId]),
            answers: { ...state.answers, [playerId]: action.answer },
        };
    }
    if (isSameAnswer(state.drafts[playerId] ?? null, answer)) return state;
    const others = without(state.drafts, [playerId]);
    return { ...state, drafts: answer ? { ...others, [playerId]: answer } : others };
}

/** Messages take some time, but whatever was in the field when it was closed should count. Only once. */
function receiveLastDraft(
    state: RoundState,
    playerId: string,
    action: PlayerAction,
    round: Round,
): RoundState {
    const isPossible =
        action.type === 'draft' && state.awaited.includes(playerId) && !state.shown.includes(playerId);
    if (!isPossible || (action.answer && !isValidAnswer(round, action.answer))) return state;
    const others = without(state.answers, [playerId]);
    return {
        ...state,
        awaited: state.awaited.filter((id) => id !== playerId),
        answers: action.answer ? { ...others, [playerId]: action.answer } : others,
    };
}

function isValidAnswer({ answerType }: Round, answer: GivenAnswer): boolean {
    if ('text' in answer) return answerType.type === 'input';
    if (answerType.type !== 'estimation') return false;
    return isMeasured(answerType.unitType)
        ? isUnitOf(answerType.unitType, answer.unit)
        : answer.unit === undefined;
}

/** Nobody can answer anymore. Whatever has been typed until now counts. */
function close(state: RoundState, step: Step): RoundState {
    const answers = { ...state.drafts, ...state.answers };
    return { ...state, step, drafts: {}, answers, timerSince: null };
}

function reduceHost(state: RoundState, action: HostAction, context: Context): RoundState {
    const round = roundOf(context);
    const { answerType } = round;
    const { step } = state;
    const isBuzzer = answerType.type === 'buzzer';
    switch (action.type) {
        case 'clip':
            return withClips(state, controlClip(state.clips, action.id, action.command, context.now));

        case 'judgeBuzz': {
            const { buzzedBy } = state;
            if (step !== 'buzzed' || buzzedBy === null || !isBuzzer) return state;
            const judged = { ...state, timerSince: null };
            if (action.correct) return { ...judged, step: 'finished', correct: [buzzedBy] };
            // A ban by the host in the meantime is more important than the wrong answer.
            const wrongBuzzes = state.banned.includes(buzzedBy)
                ? state.wrongBuzzes
                : [...new Set([...state.wrongBuzzes, buzzedBy])];
            if (!answerType.openAgain) return { ...judged, step: 'finished', wrongBuzzes };
            return {
                ...judged,
                step: 'answering',
                buzzedBy: null,
                wrongBuzzes,
                banned: answerType.bannedAfterWrong
                    ? [...new Set([...state.banned, buzzedBy])]
                    : state.banned,
                opening: state.opening + 1,
            };
        }

        case 'setBanned': {
            const { playerId, banned } = action;
            const isPossible = isBuzzer && (step === 'answering' || step === 'buzzed');
            if (!isPossible || state.banned.includes(playerId) === banned) return state;
            const withoutPlayer = (ids: readonly string[]) => ids.filter((id) => id !== playerId);
            return {
                ...state,
                banned: banned ? [...state.banned, playerId] : withoutPlayer(state.banned),
                wrongBuzzes: withoutPlayer(state.wrongBuzzes),
            };
        }

        case 'startTimer':
            return step === (isBuzzer ? 'buzzed' : 'answering')
                ? { ...state, timerSince: context.now }
                : state;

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
            if (step !== 'answering' || isBuzzer) return state;
            return {
                ...close(state, 'closed'),
                awaited: context.players.map(({ id }) => id).filter((id) => !state.answers[id]),
            };

        case 'showAnswer': {
            const { playerId } = action;
            const isPossible =
                step === 'closed' && state.answers[playerId] && !state.shown.includes(playerId);
            return isPossible ? { ...state, shown: [...state.shown, playerId] } : state;
        }

        case 'showSolution': {
            if (step !== 'closed') return state;
            const correct = suggestCorrect(round, state.answers);
            // With a single closest estimation, there is nothing left to decide.
            const isClear = answerType.type === 'estimation' && correct.length === 1;
            return {
                ...state,
                step: isClear ? 'finished' : 'solution',
                shown: Object.keys(state.answers),
                correct,
            };
        }

        case 'mark': {
            const { playerId, correct } = action;
            const isPossible = step === 'solution' && context.players.some(({ id }) => id === playerId);
            if (!isPossible || state.correct.includes(playerId) === correct) return state;
            const others = state.correct.filter((id) => id !== playerId);
            return { ...state, correct: correct ? [...others, playerId] : others };
        }

        case 'confirm':
            return step === 'solution' ? { ...state, step: 'finished' } : state;

        case 'endRound': {
            if (step === 'solution' || step === 'finished') return state;
            const closed = close(state, 'finished');
            return { ...closed, shown: Object.keys(closed.answers) };
        }
    }
}

function withClips(state: RoundState, clips: Clips): RoundState {
    return clips === state.clips ? state : { ...state, clips };
}

export function reduce(
    state: RoundState,
    event: GameEvent<PlayerAction, HostAction>,
    context: Context,
): RoundState {
    return event.from === 'player'
        ? reducePlayer(state, event.playerId, event.action, context)
        : reduceHost(state, event.action, context);
}

// ---- Judging ----

function normalize(text: string): string {
    return text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function suggestCorrect(round: Round, answers: Answers): string[] {
    if (round.answerType.type === 'estimation') {
        return rankEstimations(round, answers)
            .filter(({ isClosest }) => isClosest)
            .map(({ playerId }) => playerId);
    }
    const solution = normalize(String(round.answer ?? ''));
    return Object.entries(answers)
        .filter(([, answer]) => 'text' in answer && normalize(answer.text) === solution)
        .map(([playerId]) => playerId);
}

export interface RankedEstimation {
    playerId: string;
    given: Quantity;
    /** The value in the unit of the solution, or null if this is the unit used by the player. */
    converted: number | null;
    /** How far it is off, in the unit of the solution. Negative if it is too low. */
    difference: number;
    isClosest: boolean;
}

/** All estimations, the closest ones first. */
export function rankEstimations(round: Round, answers: Answers): RankedEstimation[] {
    const { answerType, answer } = round;
    if (answerType.type !== 'estimation' || typeof answer !== 'number') return [];
    const { unitType } = answerType;
    const unit = isMeasured(unitType) ? answerType.unit : undefined;

    const ranked = Object.entries(answers)
        .flatMap(([playerId, given]) => ('value' in given ? [{ playerId, given }] : []))
        .map((entry) => ({ ...entry, distance: distance(unitType, entry.given, { value: answer, unit }) }))
        .sort((a, b) => a.distance - b.distance);
    const closest = ranked[0]?.distance ?? 0;
    return ranked.map(({ playerId, given, distance }) => {
        const value = convert(unitType, given, unit);
        return {
            playerId,
            given,
            converted: given.unit === unit ? null : value,
            // Conversions are not exact, but the distance takes care of that.
            difference: distance === 0 ? 0 : value - answer,
            isClosest: isSameDistance(distance, closest),
        };
    });
}

export function roundResult(state: RoundState): Record<string, number> | null {
    return state.step === 'finished' ? Object.fromEntries(state.correct.map((id) => [id, 1])) : null;
}

// ---- What players see ----

const solutionSchema = z.union([z.string(), z.number()]);

export const playerViewSchema = z.object({
    step: z.enum(STEPS),
    clips: clipsSchema,
    opening: z.number(),
    buzzedBy: z.string().nullable(),
    wrongBuzzes: z.array(z.string()),
    banned: z.array(z.string()),
    timerSince: z.number().nullable(),
    /** Who has logged in an answer. */
    answered: z.array(z.string()),
    ownAnswer: givenAnswerSchema.nullable(),
    /** Typed, but not logged in. Brings the text back after reloading the page. */
    ownDraft: givenAnswerSchema.nullable(),
    /** The answers that have been revealed. */
    shown: z.record(z.string(), givenAnswerSchema),
    /** Null until it is revealed. */
    solution: solutionSchema.nullable(),
    /** Who gets the point. Null until the round is finished. */
    correct: z.array(z.string()).nullable(),
});
export type PlayerView = z.infer<typeof playerViewSchema>;

export function viewFor(state: RoundState, playerId: string, context: Context): PlayerView {
    const { step, answers } = state;
    const isFinished = step === 'finished';
    return {
        step,
        clips: state.clips,
        opening: state.opening,
        buzzedBy: state.buzzedBy,
        wrongBuzzes: [...state.wrongBuzzes],
        banned: [...state.banned],
        timerSince: state.timerSince,
        answered: Object.keys(answers),
        ownAnswer: answers[playerId] ?? null,
        ownDraft: state.drafts[playerId] ?? null,
        shown: Object.fromEntries(Object.entries(answers).filter(([id]) => state.shown.includes(id))),
        solution: isFinished || step === 'solution' ? (roundOf(context).answer ?? '') : null,
        correct: isFinished ? [...state.correct] : null,
    };
}
