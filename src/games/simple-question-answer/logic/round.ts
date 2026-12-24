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

export type Step = 'answering' | 'buzzed' | 'judging' | 'revealed';

/** The complete state, as the host knows it. */
export interface RoundState {
    step: Step;
    clips: Clips;
    /** Counts how often the buzzers have been opened, so that late buzzes can be recognized. */
    opening: number;
    buzzedBy: string | null;
    /** Everyone who has already answered wrongly after buzzing. */
    wrongBuzzes: readonly string[];
    answers: Readonly<Record<string, GivenAnswer>>;
    /** Who gets the point. Filled when judging, or by a correct answer after buzzing. */
    correct: readonly string[];
}

export const playerActionSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('buzz'), opening: z.number() }),
    z.object({ type: z.literal('answer'), answer: givenAnswerSchema }),
]);
export type PlayerAction = z.infer<typeof playerActionSchema>;

export type HostAction =
    | { type: 'judgeBuzz'; correct: boolean }
    | { type: 'closeAnswering' }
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
        answers: {},
        correct: [],
    };
}

export function isBanned(state: RoundState, playerId: string, { answerType }: Round): boolean {
    return (
        answerType.type === 'buzzer' && answerType.bannedAfterWrong && state.wrongBuzzes.includes(playerId)
    );
}

function reducePlayer(
    state: RoundState,
    playerId: string,
    action: PlayerAction,
    context: Context,
): RoundState {
    if (state.step !== 'answering') return state;
    const round = roundOf(context);
    const { answerType } = round;

    if (action.type === 'buzz') {
        const isPossible =
            answerType.type === 'buzzer' &&
            action.opening === state.opening &&
            !isBanned(state, playerId, round);
        return isPossible
            ? { ...state, step: 'buzzed', buzzedBy: playerId, clips: stopAllClips(state.clips, context.now) }
            : state;
    }

    const { answer } = action;
    if (state.answers[playerId] || !isValidAnswer(round, answer)) return state;
    return { ...state, answers: { ...state.answers, [playerId]: answer } };
}

function isValidAnswer({ answerType }: Round, answer: GivenAnswer): boolean {
    if ('text' in answer) return answerType.type === 'input';
    if (answerType.type !== 'estimation') return false;
    return isMeasured(answerType.unitType)
        ? isUnitOf(answerType.unitType, answer.unit)
        : answer.unit === undefined;
}

function reduceHost(state: RoundState, action: HostAction, context: Context): RoundState {
    const round = roundOf(context);
    const { answerType } = round;
    switch (action.type) {
        case 'clip':
            return withClips(state, controlClip(state.clips, action.id, action.command, context.now));

        case 'judgeBuzz': {
            if (state.step !== 'buzzed' || state.buzzedBy === null) return state;
            if (action.correct) return { ...state, step: 'revealed', correct: [state.buzzedBy] };
            const wrongBuzzes = [...new Set([...state.wrongBuzzes, state.buzzedBy])];
            return answerType.type === 'buzzer' && answerType.openAgain
                ? { ...state, step: 'answering', buzzedBy: null, wrongBuzzes, opening: state.opening + 1 }
                : { ...state, step: 'revealed', wrongBuzzes };
        }

        case 'endRound':
            return state.step === 'answering' && answerType.type === 'buzzer'
                ? { ...state, step: 'revealed' }
                : state;

        case 'closeAnswering':
            return state.step === 'answering' && answerType.type !== 'buzzer'
                ? { ...state, step: 'judging', correct: suggestCorrect(round, state.answers) }
                : state;

        case 'mark': {
            const canBeMarked =
                state.step === 'judging' && answerType.type === 'input' && state.answers[action.playerId];
            if (!canBeMarked) return state;
            const others = state.correct.filter((id) => id !== action.playerId);
            return { ...state, correct: action.correct ? [...others, action.playerId] : others };
        }

        case 'confirm':
            return state.step === 'judging' ? { ...state, step: 'revealed' } : state;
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

function suggestCorrect(round: Round, answers: RoundState['answers']): string[] {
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
    isClosest: boolean;
}

/** All estimations, the closest ones first. */
export function rankEstimations(round: Round, answers: RoundState['answers']): RankedEstimation[] {
    const { answerType, answer } = round;
    if (answerType.type !== 'estimation' || typeof answer !== 'number') return [];
    const { unitType } = answerType;
    const unit = isMeasured(unitType) ? answerType.unit : undefined;

    const ranked = Object.entries(answers)
        .flatMap(([playerId, given]) => ('value' in given ? [{ playerId, given }] : []))
        .map((entry) => ({ ...entry, distance: distance(unitType, entry.given, { value: answer, unit }) }))
        .sort((a, b) => a.distance - b.distance);
    const closest = ranked[0]?.distance ?? 0;
    return ranked.map(({ playerId, given, distance }) => ({
        playerId,
        given,
        converted: given.unit === unit ? null : convert(unitType, given, unit),
        isClosest: isSameDistance(distance, closest),
    }));
}

export function roundResult(state: RoundState): Record<string, number> | null {
    return state.step === 'revealed' ? Object.fromEntries(state.correct.map((id) => [id, 1])) : null;
}

// ---- What players see ----

const solutionSchema = z.union([z.string(), z.number()]);

export const playerViewSchema = z.object({
    step: z.enum(['answering', 'buzzed', 'judging', 'revealed']),
    clips: clipsSchema,
    opening: z.number(),
    buzzedBy: z.string().nullable(),
    wrongBuzzes: z.array(z.string()),
    isBanned: z.boolean(),
    /** Who has logged in an answer. */
    answered: z.array(z.string()),
    ownAnswer: givenAnswerSchema.nullable(),
    /** Null until the solution is revealed. */
    revealed: z
        .object({
            solution: solutionSchema.optional(),
            answers: z.record(z.string(), givenAnswerSchema),
            correct: z.array(z.string()),
        })
        .nullable(),
});
export type PlayerView = z.infer<typeof playerViewSchema>;

export function viewFor(state: RoundState, playerId: string, context: Context): PlayerView {
    const round = roundOf(context);
    return {
        step: state.step,
        clips: state.clips,
        opening: state.opening,
        buzzedBy: state.buzzedBy,
        wrongBuzzes: [...state.wrongBuzzes],
        isBanned: isBanned(state, playerId, round),
        answered: Object.keys(state.answers),
        ownAnswer: state.answers[playerId] ?? null,
        revealed:
            state.step === 'revealed'
                ? { solution: round.answer, answers: state.answers, correct: [...state.correct] }
                : null,
    };
}
