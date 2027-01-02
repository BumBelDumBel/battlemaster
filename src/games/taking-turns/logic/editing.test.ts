import { describe, expect, it } from 'vitest';
import { en } from '../texts/en.ts';
import { rules } from '../ui/rules.ts';
import { addEntries, createGame, createRound, findProblems, roundLabel, toEntry } from './editing.ts';
import { ROUND_EVENTS } from './log.ts';
import { gameSchema, type Game, type Round } from './schema.ts';

const gameWith = (...rounds: Round[]): Game => ({ ...createGame('Test'), rounds });
const codesOf = (...rounds: Round[]) => findProblems(gameWith(...rounds)).map(({ code }) => code);

const LIST: Round = {
    kind: 'list',
    question: 'Mountains',
    numbered: true,
    entries: [{ text: 'Mount Everest | Sagarmatha' }, { text: 'K2' }],
};

describe('a new game', () => {
    it('fits the schema, with a new round', () => {
        const game = createGame('Test');
        const filled = { ...game, rounds: [createRound(game)] };
        expect(gameSchema.parse(filled)).toEqual(filled);
    });
});

describe('a list', () => {
    it('needs a question and a text for each entry', () => {
        expect(codesOf(LIST)).toEqual([]);
        expect(codesOf({ ...LIST, question: ' ', entries: [{ text: '' }, { text: 'K2' }] })).toEqual([
            'questionMissing',
            'entryMissing',
        ]);
    });

    it('cannot have the same name twice', () => {
        const entries = [...LIST.entries, { text: 'sagarmatha' }];
        expect(codesOf({ ...LIST, entries })).toEqual(['equalEntries']);
    });

    it('gets pasted entries in place of empty ones', () => {
        const pasted = [toEntry(['Lhotse']), toEntry(['Makalu', '', 'Kama Dori'])];
        expect(addEntries([{ text: 'K2' }, { text: '' }], pasted)).toEqual([
            { text: 'K2' },
            { text: 'Lhotse' },
            { text: 'Makalu | Kama Dori' },
        ]);
    });
});

describe('the list of rounds', () => {
    it('shows the short name, or else the question', () => {
        expect(roundLabel(LIST)).toBe('Mountains');
        expect(roundLabel({ ...LIST, shortName: 'High' })).toBe('High');
        expect(roundLabel({ ...LIST, shortName: ' ' })).toBe('Mountains');
    });
});

describe('the automatic rules', () => {
    it('only explain what occurs', () => {
        expect(rules(gameWith())).toEqual([]);
        expect(rules(gameWith(LIST))).toEqual(['turns', 'list', 'strikes1', 'nobody']);
        expect(rules(gameWith({ ...LIST, nothingLeft: 'fewestStrikes' }))).toContain('everyone');
        expect(rules(gameWith(LIST, { ...LIST, strikes: 3, nothingLeft: 'everyone' }))).toEqual([
            'turns',
            'list',
            'strikesVary',
        ]);
    });
});

describe('the texts', () => {
    it('exist for every event', () => {
        const keys = Object.keys(en.log);
        expect(ROUND_EVENTS.filter((code) => !keys.includes(code) && !keys.includes(`${code}_one`))).toEqual(
            [],
        );
    });
});
