/** Comparing what someone has typed with a list of correct texts. */

/** Letters that do not consist of another one and an accent. */
const OTHER_LETTERS: Readonly<Record<string, string>> = {
    ß: 'ss',
    æ: 'ae',
    œ: 'oe',
    ø: 'o',
    đ: 'd',
    ð: 'd',
    ł: 'l',
    þ: 'th',
    ı: 'i',
};

/**
 * Two texts with the same key are seen as equal: upper and lower case, accents, spaces, hyphens and punctuation do
 * not matter. Symbols do, as in "C" and "C++". Typing errors are not recognized.
 */
export function textKey(text: string): string {
    const plain = text
        .normalize('NFKD')
        .toLowerCase()
        .replace(/[ßæœøđðłþı]/g, (letter) => OTHER_LETTERS[letter] ?? letter);
    const key = plain.replace(/[^\p{L}\p{N}\p{S}#]/gu, '');
    // Something that only consists of punctuation should not be the same as everything else of that kind.
    return key === '' ? plain.trim() : key;
}

/** Other spellings of the same text are separated by this. */
const SEPARATOR = '|';

/** All ways to write an entry. The first one is shown. */
export function spellingsOf(entry: string): string[] {
    return entry
        .split(SEPARATOR)
        .map((text) => text.trim())
        .filter((text) => text !== '');
}

export function nameOfEntry(entry: string): string {
    return spellingsOf(entry)[0] ?? '';
}

const indexes = new WeakMap<readonly string[], ReadonlyMap<string, number>>();

/** The same list is searched again and again, with every answer of every player. */
function indexOf(entries: readonly string[]): ReadonlyMap<string, number> {
    const known = indexes.get(entries);
    if (known) return known;
    const index = new Map<string, number>();
    for (const [position, entry] of entries.entries()) {
        for (const spelling of spellingsOf(entry)) {
            const key = textKey(spelling);
            if (!index.has(key)) index.set(key, position);
        }
    }
    indexes.set(entries, index);
    return index;
}

/** The position of the entry with this spelling, or null if there is none. */
export function findEntry(entries: readonly string[], text: string): number | null {
    return indexOf(entries).get(textKey(text)) ?? null;
}

/** The first spelling that belongs to two entries, or null if there is none. */
export function findDuplicate(entries: readonly string[]): string | null {
    for (const [position, entry] of entries.entries()) {
        const duplicate = spellingsOf(entry).find((spelling) => findEntry(entries, spelling) !== position);
        if (duplicate !== undefined) return duplicate;
    }
    return null;
}
