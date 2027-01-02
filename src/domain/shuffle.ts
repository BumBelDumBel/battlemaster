/** Returns a copy in a random order. */
export function shuffled<T>(items: readonly T[], random: (limit: number) => number): T[] {
    const result = [...items];
    for (let last = result.length - 1; last > 0; last--) {
        const other = random(last + 1);
        const [a, b] = [result[last], result[other]];
        if (a !== undefined && b !== undefined) [result[last], result[other]] = [b, a];
    }
    return result;
}
