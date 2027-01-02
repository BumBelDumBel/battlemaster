import { describe, expect, it } from 'vitest';
import {
    goOn,
    isLastStep,
    nextStepAt,
    pauseSteps,
    runSteps,
    setAutoSteps,
    startSteps,
    type Steps,
} from './steps.ts';

const waiting: Steps = { index: 0, count: 3, seconds: 5, isAuto: true, hasStarted: false, since: null };

describe('steps', () => {
    it('only run after they have started', () => {
        expect(nextStepAt(runSteps(waiting, 1000))).toBeNull();
        const started = startSteps(waiting, 1000);
        expect(nextStepAt(started)).toBe(6000);
        // A second click does not give more time.
        expect(startSteps(started, 3000)).toBe(started);
    });

    it('start the time of every step from the beginning, until the last one', () => {
        const second = goOn(startSteps(waiting, 1000), 2000);
        expect(second).toMatchObject({ index: 1, since: 2000 });
        const last = goOn(second, 3000);
        expect(isLastStep(last)).toBe(true);
        expect(nextStepAt(last)).toBeNull();
        expect(goOn(last, 4000)).toBe(last);
    });

    it('start by going on', () => {
        expect(goOn(waiting, 1000)).toMatchObject({ index: 1, hasStarted: true, since: 1000 });
    });

    it('can be paused, and then start the step again', () => {
        const paused = pauseSteps(startSteps(waiting, 1000));
        expect(nextStepAt(paused)).toBeNull();
        expect(nextStepAt(runSteps(paused, 9000))).toBe(14_000);
    });

    it('can be switched between the host and the time', () => {
        const byHost = setAutoSteps(startSteps(waiting, 1000), false, 2000);
        expect(nextStepAt(byHost)).toBeNull();
        expect(nextStepAt(goOn(byHost, 3000))).toBeNull();
        expect(nextStepAt(setAutoSteps(byHost, true, 4000))).toBe(9000);
    });
});
