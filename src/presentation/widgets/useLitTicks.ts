import { useEffect, useEffectEvent, useState } from 'react';

export const TICKS = 5;

/** A timer that is running, in times of the host. */
export interface TimerSpan {
    /** In milliseconds. */
    since: number;
    seconds: number;
}

/**
 * How many seconds of the timer have passed, up to the end. The component needs its own instance for
 * every start of the timer (React key).
 */
export function usePassedSeconds({ since, seconds }: TimerSpan, hostNow: () => number): number {
    const countPassed = () => Math.min(seconds, Math.max(0, Math.floor((hostNow() - since) / 1000)));
    const [passed, setPassed] = useState(countPassed);
    const update = useEffectEvent(() => setPassed(countPassed()));

    useEffect(() => {
        const interval = setInterval(() => update(), 100);
        return () => clearInterval(interval);
    }, []);

    return passed;
}

/** The ticks stand for the last seconds. Null as long as there is more time left. */
export function litTicks({ seconds }: TimerSpan, passed: number): number | null {
    const left = seconds - passed;
    return left > TICKS ? null : TICKS - left;
}
