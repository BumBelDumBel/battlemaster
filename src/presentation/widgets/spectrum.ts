/** How loud the parts of a sound are, from low to high tones. Only meant for showing it. */

const WINDOW = 1024;
const QUIETEST_DB = -62;
const LOUDEST_DB = -14;
const LOWEST_HZ = 60;

/** Enough for a small visualizer, and long files do not need much memory this way. */
export const SPECTRUM_SAMPLE_RATE = 12_000;

/** The strength of all frequencies of the window, with an iterative fast Fourier transform. */
function transform(samples: Float32Array, start: number): Float32Array {
    const real = new Float32Array(WINDOW);
    const imaginary = new Float32Array(WINDOW);
    const bits = Math.log2(WINDOW);
    for (let i = 0; i < WINDOW; i++) {
        let reversed = 0;
        for (let bit = 0; bit < bits; bit++) reversed |= ((i >> bit) & 1) << (bits - 1 - bit);
        const fade = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WINDOW - 1));
        real[reversed] = (samples[start + i] ?? 0) * fade;
    }
    for (let size = 2; size <= WINDOW; size *= 2) {
        const half = size / 2;
        for (let offset = 0; offset < half; offset++) {
            const angle = (-2 * Math.PI * offset) / size;
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            for (let a = offset; a < WINDOW; a += size) {
                const b = a + half;
                const [realB, imaginaryB] = [real[b] ?? 0, imaginary[b] ?? 0];
                const turnedReal = realB * cos - imaginaryB * sin;
                const turnedImaginary = realB * sin + imaginaryB * cos;
                real[b] = (real[a] ?? 0) - turnedReal;
                imaginary[b] = (imaginary[a] ?? 0) - turnedImaginary;
                real[a] = (real[a] ?? 0) + turnedReal;
                imaginary[a] = (imaginary[a] ?? 0) + turnedImaginary;
            }
        }
    }
    return real
        .subarray(0, WINDOW / 2)
        .map((value, index) => (Math.hypot(value, imaginary[index] ?? 0) * 4) / WINDOW);
}

/** The levels around the given time in seconds, each from 0 (silent) to 1 (loud). */
export function levelsAt(samples: Float32Array, sampleRate: number, time: number, bars: number): number[] {
    const strengths = transform(samples, Math.round(time * sampleRate) - WINDOW / 2);
    const highest = sampleRate / 2;
    // Every bar covers the same musical interval, because that is how people hear.
    const edge = (bar: number) => (LOWEST_HZ * (highest / LOWEST_HZ) ** (bar / bars) * WINDOW) / sampleRate;
    return Array.from({ length: bars }, (_, bar) => {
        const first = Math.floor(edge(bar));
        const last = Math.max(first + 1, Math.floor(edge(bar + 1)));
        const strength = Math.max(...strengths.subarray(first, last));
        const decibels = 20 * Math.log10(strength || Number.MIN_VALUE);
        return Math.min(1, Math.max(0, (decibels - QUIETEST_DB) / (LOUDEST_DB - QUIETEST_DB)));
    });
}
