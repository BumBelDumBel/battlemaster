/** How far a number can be off and still count. All values have the same unit. */

/** Differences like 1.1 - 1 are off by the last binary digits. */
const clean = (value: number) => Number(value.toPrecision(15));

/** The border itself still counts. */
export function isWithin(value: number, target: number, tolerance: number): boolean {
    if (value === target) return true;
    if (tolerance === 0) return false;
    const roundingError = 16 * Number.EPSILON * Math.max(Math.abs(value), Math.abs(target));
    return Math.abs(value - target) <= tolerance + roundingError;
}

/** The lowest and the highest number that count. */
export function acceptedRange(target: number, tolerance: number): [number, number] {
    return [clean(target - tolerance), clean(target + tolerance)];
}

export function isGrowing(tolerances: readonly number[]): boolean {
    return tolerances.every((value, index) => index === 0 || value > (tolerances[index - 1] ?? 0));
}

const SUGGESTED_PERCENT = [0, 1, 2, 3, 5, 10, 15];
/** With less, rounding to whole numbers has left nothing that could grow. */
const MIN_SUGGESTED = 4;

/** Numbers that are easy to say: 8.28 becomes 8, 41.4 becomes 40, and 124 becomes 120. */
function simplify(value: number): number {
    if (value === 0) return 0;
    const size = 10 ** Math.floor(Math.log10(value));
    const digits = value / size;
    const step = digits < 2 ? 0.1 : digits < 5 ? 0.5 : 1;
    return clean(Math.round(digits / step) * step * size);
}

/** Steps that fit to the size of a number. Not for years, which would be far too large. */
export function suggestTolerances(target: number): number[] {
    const exact = SUGGESTED_PERCENT.map((percent) => simplify((Math.abs(target) * percent) / 100));
    const whole = [...new Set(exact.map(Math.round))];
    return Number.isInteger(target) && whole.length >= MIN_SUGGESTED ? whole : [...new Set(exact)];
}
