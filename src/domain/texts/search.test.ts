import { describe, expect, it } from 'vitest';
import { matchName } from './search.ts';

const kingdom = { name: 'United Kingdom', aliases: ['UK', 'Great Britain'], codes: ['GB', 'GBR'] };

describe('matchName', () => {
    it.each([
        ['united kingdom', { rank: 0, alias: null }],
        ['U.K.', { rank: 0, alias: 'UK' }],
        ['gbr', { rank: 0, alias: 'GBR' }],
        ['unit', { rank: 1, alias: null }],
        ['king', { rank: 2, alias: null }],
        ['brit', { rank: 3, alias: 'Great Britain' }],
        // Codes have to be complete.
        ['g', { rank: 3, alias: 'Great Britain' }],
        ['ingdom', null],
        [' ', null],
    ])('finds "%s"', (text, match) => {
        expect(matchName(kingdom, text)).toEqual(match);
    });

    it('ignores accents and apostrophes, and finds several words', () => {
        expect(matchName({ name: 'Ivory Coast', aliases: ["Côte d'Ivoire"] }, 'cote divoire')?.rank).toBe(0);
        expect(matchName({ name: 'United States of America' }, 'states of am')?.rank).toBe(2);
        expect(matchName({ name: 'Guinea-Bissau' }, 'bissau')?.rank).toBe(2);
    });
});
