import { useEffect, useEffectEvent, useState } from 'react';

export const TICKS = 5;

/**
 * How many seconds of the timer have passed, up to the end. The component needs its own instance for
 * every start of the timer (React key).
 */
export function useLitTicks(since: number, hostNow: () => number): number {
    const countLit = () => Math.min(TICKS, Math.max(0, Math.floor((hostNow() - since) / 1000)));
    const [lit, setLit] = useState(countLit);
    const update = useEffectEvent(() => setLit(countLit()));

    useEffect(() => {
        const interval = setInterval(() => update(), 100);
        return () => clearInterval(interval);
    }, []);

    return lit;
}
