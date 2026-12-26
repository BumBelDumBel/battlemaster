import { describe, expect, it } from 'vitest';
import { levelsAt, SPECTRUM_SAMPLE_RATE as RATE } from './spectrum.ts';

const BARS = 24;
const tone = (hertz: number) =>
    Float32Array.from({ length: RATE }, (_, i) => Math.sin((2 * Math.PI * hertz * i) / RATE));
const loudest = (levels: number[]) => levels.indexOf(Math.max(...levels));

describe('levelsAt', () => {
    it('is silent if nothing can be heard', () => {
        expect(levelsAt(new Float32Array(RATE), RATE, 0.5, BARS)).toEqual(Array(BARS).fill(0));
        // Also after the end of the clip.
        expect(levelsAt(tone(440), RATE, 60, BARS)).toEqual(Array(BARS).fill(0));
    });

    it('shows low tones on the left and high ones on the right', () => {
        const low = levelsAt(tone(110), RATE, 0.5, BARS);
        const high = levelsAt(tone(3000), RATE, 0.5, BARS);
        expect(Math.max(...low)).toBe(1);
        expect(loudest(low)).toBeLessThan(BARS / 3);
        expect(loudest(high)).toBeGreaterThan(BARS / 2);
        expect(high[0]).toBeLessThan(0.2);
    });
});
