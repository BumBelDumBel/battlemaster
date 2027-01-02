import { z } from 'zod';

/** A timer that the host can start during a round. What happens at its end is up to the game. */

export const TIMER_SECONDS = [5, 10, 15, 20, 30, 60, 90, 120, 180] as const;
export type TimerSeconds = (typeof TIMER_SECONDS)[number];
export const timerSecondsSchema = z.literal(TIMER_SECONDS);

export const runningTimerSchema = z.object({
    /** Time of the host in milliseconds. */
    since: z.number(),
    seconds: timerSecondsSchema,
});
export type RunningTimer = z.infer<typeof runningTimerSchema>;

/** When the time is up, in milliseconds. */
export const endOfTimer = ({ since, seconds }: RunningTimer) => since + seconds * 1000;
