import { z } from 'zod';

/** Something that goes on step by step during a round, by itself or whenever the host wants. */

export const MIN_STEP_SECONDS = 1;
export const MAX_STEP_SECONDS = 60;

export const stepsSchema = z.object({
    /** The current one, from 0. */
    index: z.int().min(0),
    count: z.int().min(1),
    /** How long a step takes if the next one comes by itself. */
    seconds: z.number(),
    /** Whether the next one comes by itself. */
    isAuto: z.boolean(),
    /** Before that, it stays at the first step. */
    hasStarted: z.boolean(),
    /** When the time of the current step has started, in milliseconds. Null while it is not running. */
    since: z.number().nullable(),
});
export type Steps = z.infer<typeof stepsSchema>;

export const isLastStep = ({ index, count }: Steps) => index >= count - 1;

/** Starts the time of the current step from the beginning, if there is anything to wait for. */
export function runSteps(steps: Steps, now: number): Steps {
    const isRunning = steps.isAuto && steps.hasStarted && !isLastStep(steps);
    return { ...steps, since: isRunning ? now : null };
}

export function pauseSteps(steps: Steps): Steps {
    return steps.since === null ? steps : { ...steps, since: null };
}

/** From now on, the steps follow each other. Has no effect a second time. */
export function startSteps(steps: Steps, now: number): Steps {
    return steps.hasStarted ? steps : runSteps({ ...steps, hasStarted: true }, now);
}

/** Going on by hand also starts the rest. */
export function goOn(steps: Steps, now: number): Steps {
    if (isLastStep(steps)) return steps;
    return runSteps({ ...steps, index: steps.index + 1, hasStarted: true }, now);
}

export function setAutoSteps(steps: Steps, isAuto: boolean, now: number): Steps {
    return steps.isAuto === isAuto ? steps : runSteps({ ...steps, isAuto }, now);
}

/** When the next step comes by itself, or null if it does not. */
export function nextStepAt({ since, seconds }: Steps): number | null {
    return since === null ? null : since + seconds * 1000;
}
