import { useEffect, useEffectEvent, useState } from 'react';

/** Whether a moment has passed, in times of the host. Changes exactly then. Never if there is none. */
export function useIsOver(until: number | null, hostNow: () => number): boolean {
    const [over, setOver] = useState<number | null>(null);
    const timeLeft = useEffectEvent((end: number) => Math.max(0, end - hostNow()));
    useEffect(() => {
        if (until === null) return;
        const timeout = setTimeout(() => setOver(until), timeLeft(until));
        return () => clearTimeout(timeout);
    }, [until]);
    return until !== null && over === until;
}
