/** Finding something by its name while it is being typed. */

export interface Searchable {
    name: string;
    /** Other names and abbreviations. */
    aliases?: readonly string[] | undefined;
    /** Only found if they are complete. Otherwise, a few letters would find far too much. */
    codes?: readonly string[] | undefined;
}

export interface Match {
    /** Lower is better. */
    rank: number;
    /** The other name or code, if it was not found by its own name. */
    alias: string | null;
}

/** Without accents, upper case and the marks of abbreviations. */
export function normalizeText(text: string): string {
    return text
        .normalize('NFD')
        .replace(/[\p{M}.'’]/gu, '')
        .toLowerCase()
        .trim();
}

const startsWord = (text: string, wanted: string) =>
    text.split(/(?<=[\s-])/).some((_, index, words) => words.slice(index).join('').startsWith(wanted));

/** The whole name is best, then its start, then the start of a word. */
export function matchName({ name, aliases = [], codes = [] }: Searchable, text: string): Match | null {
    const wanted = normalizeText(text);
    if (wanted === '') return null;
    const own = normalizeText(name);
    if (own === wanted) return { rank: 0, alias: null };
    const exact = [...aliases, ...codes].find((alias) => normalizeText(alias) === wanted);
    if (exact !== undefined) return { rank: 0, alias: exact };
    if (own.startsWith(wanted)) return { rank: 1, alias: null };
    if (startsWord(own, wanted)) return { rank: 2, alias: null };
    const other = aliases.find((alias) => startsWord(normalizeText(alias), wanted));
    return other === undefined ? null : { rank: 3, alias: other };
}
