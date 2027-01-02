import { useEffect, useState } from 'react';
import { countDecimals } from '@/domain/numbers/numberFormat.ts';

const DURATION_MS = 1000;

const isStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Counts from a start to a value, which takes a second. It gets slower at the end. */
export function useCountUp(start: number, value: number): number {
    const [progress, setProgress] = useState(() => (start === value || isStill() ? 1 : 0));
    useEffect(() => {
        if (start === value || isStill()) return;
        const begin = performance.now();
        let frame = requestAnimationFrame(function next() {
            const passed = Math.min(1, (performance.now() - begin) / DURATION_MS);
            setProgress(1 - (1 - passed) ** 3);
            if (passed < 1) frame = requestAnimationFrame(next);
        });
        return () => cancelAnimationFrame(frame);
    }, [start, value]);
    if (progress === 1) return value;
    return Number((start + (value - start) * progress).toFixed(Math.min(20, countDecimals(value))));
}
