import { isWithin } from '@/domain/numbers/tolerance.ts';
import {
    goOn,
    isLastStep,
    nextStepAt,
    pauseSteps,
    runSteps,
    setAutoSteps,
    startSteps,
    type Steps,
} from '@/domain/steps.ts';
import type { RoundState } from './round.ts';
import { isYear, type AnswerType, type Game, type Round } from './schema.ts';
import { inheritedStepSeconds, STANDARD_STEP_SECONDS } from './settings.ts';

/** Rounds with a buzzer that go on step by step, e.g. with a growing tolerance. */

export type StepAction =
    | { type: 'startSteps' }
    /** Earlier than by itself, or if only the host goes on. */
    | { type: 'nextStep' }
    | { type: 'setAutoSteps'; isAuto: boolean };

/** The steps at the start of a round, or null if the answer type has none. */
export function createSteps(game: Game, answerType: AnswerType, now: number): Steps | null {
    if (answerType.type !== 'tolerance' && answerType.type !== 'hints') return null;
    const { type, stepSeconds = inheritedStepSeconds(game, type) } = answerType;
    const created: Steps = {
        index: 0,
        count: stepCountOf(answerType),
        // The host can still switch to it.
        seconds: stepSeconds ?? STANDARD_STEP_SECONDS[type],
        isAuto: stepSeconds !== null,
        hasStarted: false,
        since: null,
    };
    // The first hint is there together with the question.
    const startsWithRound = answerType.type === 'hints' || answerType.start === 'round';
    return startsWithRound ? startSteps(created, now) : created;
}

/** How many steps a round has at most. */
export function stepCountOf(answerType: AnswerType): number {
    if (answerType.type === 'tolerance') return answerType.steps.length;
    return answerType.type === 'hints' ? answerType.hints.length : 1;
}

/** What a correct answer is worth: one point for each hint that is still hidden, and one more. */
export const pointsForHint = ({ index, count }: Pick<Steps, 'index' | 'count'>) => count - index;

/** Whoever had to wait for the next step can buzz again. */
function goToNext(state: RoundState, steps: Steps, now: number): RoundState {
    const next = goOn(steps, now);
    if (next === steps) return state;
    const { waiting } = state;
    return {
        ...state,
        steps: next,
        waiting: [],
        banned: state.banned.filter((id) => !waiting.includes(id)),
        wrongBuzzes: state.wrongBuzzes.filter((id) => !waiting.includes(id)),
    };
}

export function reduceSteps(state: RoundState, action: StepAction, now: number): RoundState {
    const { steps, step } = state;
    if (!steps) return state;
    if (action.type === 'setAutoSteps') {
        const isOver = step !== 'answering' && step !== 'buzzed';
        const changed = setAutoSteps(steps, action.isAuto, now);
        return isOver || changed === steps ? state : { ...state, steps: changed };
    }
    // While someone is answering, everything else waits.
    if (step !== 'answering') return state;
    if (action.type === 'nextStep') return goToNext(state, steps, now);
    const started = startSteps(steps, now);
    return started === steps ? state : { ...state, steps: started };
}

/** When the next step comes by itself. */
export function stepAt({ steps }: RoundState): number | null {
    return steps && nextStepAt(steps);
}

export function passSteps(state: RoundState, now: number): RoundState {
    const at = stepAt(state);
    return state.steps && at !== null && now >= at ? goToNext(state, state.steps, now) : state;
}

/** The time only runs while everyone can buzz. Afterwards, the current step starts from the beginning. */
export function settleSteps(before: RoundState, after: RoundState, now: number): RoundState {
    if (!after.steps) return after;
    const steps =
        after.step !== 'answering'
            ? pauseSteps(after.steps)
            : before.step !== 'answering'
              ? runSteps(after.steps, now)
              : after.steps;
    return steps === after.steps ? after : { ...after, steps };
}

/** Whether someone has to wait after a wrong answer. After the last step, there is nothing to wait for. */
export function canWait({ steps }: RoundState): boolean {
    return steps !== null && !isLastStep(steps);
}

/** How far a guess can be off at the moment. */
export function toleranceAt(answerType: AnswerType, steps: Pick<Steps, 'index'> | null): number {
    return answerType.type === 'tolerance' ? (answerType.steps[steps?.index ?? 0] ?? 0) : 0;
}

/** Null if it cannot be judged, e.g. because a year has to be a whole number. */
export function judgeGuess(
    { answer, answerType }: Round,
    steps: Steps | null,
    value: number,
): boolean | null {
    const isPossible =
        answerType.type === 'tolerance' &&
        typeof answer === 'number' &&
        Number.isFinite(value) &&
        (!isYear(answerType) || Number.isInteger(value));
    return isPossible ? isWithin(value, answer, toleranceAt(answerType, steps)) : null;
}
