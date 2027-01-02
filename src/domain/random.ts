/** Randomness that is the same for everyone, without having to send it. */

/** A number for a text, e.g. so that every file has its own random order. */
export function seedOf(text: string): number {
    let hash = 2166136261;
    for (const character of text) hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), 16777619);
    return hash >>> 0;
}

/** Always returns the same numbers from 0 to 1 for the same seed (Mulberry32). */
export function randomFrom(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let value = Math.imul(state ^ (state >>> 15), state | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

/** The numbers from 0 to `count` - 1 in a random order (Fisher-Yates). */
export function shuffledIndexes(count: number, seed: number): number[] {
    const random = randomFrom(seed);
    const indexes = Array.from({ length: count }, (_, index) => index);
    for (let last = count - 1; last > 0; last--) {
        const other = Math.floor(random() * (last + 1));
        [indexes[last], indexes[other]] = [indexes[other] ?? 0, indexes[last] ?? 0];
    }
    return indexes;
}
