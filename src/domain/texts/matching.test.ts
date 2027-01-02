import { describe, expect, it } from 'vitest';
import { findDuplicate, findEntry, nameOfEntry, spellingsOf, textKey } from './matching.ts';

describe('comparing texts', () => {
    it.each([
        ["Côte d'Ivoire", 'cote divoire'],
        ['Guinea-Bissau', 'guinea bissau'],
        ['St. Lucia', 'St Lucia'],
        ['Straße', 'STRASSE'],
        ['Smørrebrød', 'smorrebrod'],
        ['İzmir', 'izmir'],
        ['Œuvre', 'oeuvre'],
    ])('sees %s and %s as equal', (a, b) => {
        expect(textKey(a)).toBe(textKey(b));
    });

    it.each([
        ['C', 'C++'],
        ['C', 'C#'],
        ['Iran', 'Iraq'],
        ['?', '!'],
        ['東京', '京都'],
    ])('sees %s and %s as different', (a, b) => {
        expect(textKey(a)).not.toBe(textKey(b));
    });
});

describe('entries of a list', () => {
    const ENTRIES = ["Ivory Coast | Côte d'Ivoire", 'Kenya', ' | '];

    it('can have several spellings', () => {
        expect(spellingsOf(ENTRIES[0] ?? '')).toEqual(['Ivory Coast', "Côte d'Ivoire"]);
        expect(nameOfEntry(ENTRIES[0] ?? '')).toBe('Ivory Coast');
        expect(nameOfEntry(ENTRIES[2] ?? '')).toBe('');
        expect(findEntry(ENTRIES, 'cote d ivoire')).toBe(0);
        expect(findEntry(ENTRIES, 'KENYA')).toBe(1);
        expect(findEntry(ENTRIES, 'Kenia')).toBeNull();
        expect(findEntry(ENTRIES, '')).toBeNull();
    });

    it('must not have the same spelling', () => {
        expect(findDuplicate(ENTRIES)).toBeNull();
        expect(findDuplicate([...ENTRIES, 'Kenia | kenya'])).toBe('kenya');
        // Harmless within the same entry.
        expect(findDuplicate(['Cote d’Ivoire | Côte d’Ivoire'])).toBeNull();
    });
});
