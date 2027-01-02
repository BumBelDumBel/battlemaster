import { toValueItem } from '@/domain/numbers/valueItems.ts';
import { describe, expect, it } from 'vitest';
import { en } from '../texts/en.ts';
import { rules } from '../ui/rules.ts';
import {
    addEntries,
    addPairs,
    addSortItems,
    changeKind,
    changeSortItems,
    changeUnitType,
    createGame,
    createRound,
    findProblems,
    listAssets,
    middleItem,
    roundLabel,
    toEntry,
    toPair,
} from './editing.ts';
import { ROUND_EVENTS } from './log.ts';
import { gameSchema, KINDS, type Game, type MatchRound, type Round, type SortRound } from './schema.ts';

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
        for (const kind of KINDS) {
            const game: Game = { ...createGame('Test'), defaults: { kind } };
            const filled = { ...game, rounds: [createRound(game)] };
            expect(gameSchema.parse(filled)).toEqual(filled);
        }
    });
});

const SORT: SortRound = {
    kind: 'sort',
    question: 'Films',
    unitType: 'year',
    direction: 'ascending',
    reference: 1,
    items: [
        { text: 'Speed', value: 1994 },
        { text: 'Alien', value: 1979, image: 'alien.png' },
        { text: 'Jaws', value: 1975 },
    ],
};

describe('another kind', () => {
    it('keeps what all kinds have', () => {
        const changed = changeKind({ ...LIST, shortName: 'High', strikes: 3 }, 'sort');
        expect(changed).toMatchObject({ kind: 'sort', shortName: 'High', question: 'Mountains', strikes: 3 });
        expect(changed).not.toHaveProperty('entries');
        expect(changeKind(LIST, 'list')).toBe(LIST);
    });
});

describe('sorting', () => {
    it('needs items with values', () => {
        expect(codesOf(SORT)).toEqual([]);
        const [first, ...others] = SORT.items;
        expect(codesOf({ ...SORT, items: [{}, ...others] })).toEqual(['itemMissing', 'valueMissing']);
        expect(codesOf({ ...SORT, items: [first ?? {}, ...others, { text: 'speed', value: 1994 }] })).toEqual(
            ['equalItems', 'equalValues'],
        );
        expect(codesOf({ ...SORT, unitType: 'custom', unit: ' ' })).toEqual(['unitMissing']);
    });

    it('compares tiebreaker items with all others', () => {
        const items = [{ text: 'Rocky', value: 1979 }, {}];
        expect(codesOf({ ...SORT, tiebreaker: { release: 'oneByOne', items } })).toEqual([
            'tiebreakerItemMissing',
            'tiebreakerValueMissing',
            'equalTiebreakerValues',
        ]);
    });

    it('keeps the reference if items are moved, edited or removed', () => {
        const [speed = {}, alien = {}, jaws = {}] = SORT.items;
        expect(changeSortItems(SORT, [alien, speed, jaws]).reference).toBe(0);
        expect(changeSortItems(SORT, [speed, { ...alien, text: 'Aliens' }, jaws]).reference).toBe(1);
        expect(changeSortItems(SORT, [speed, jaws]).reference).toBe(0);
        const withEmpty = { ...SORT, items: [{}, speed, alien], reference: 2 };
        expect(addSortItems(withEmpty, [jaws])).toMatchObject({ items: [speed, alien, jaws], reference: 1 });
    });

    it('recommends an item from the middle', () => {
        expect(middleItem(SORT)).toBe(1);
        expect(middleItem({ ...SORT, items: [{}, {}, {}] })).toBeNull();
    });

    it('reads pasted lines with a value at the end', () => {
        expect(toValueItem(['Alien', '1979'], 'year')).toEqual({ text: 'Alien', value: 1979 });
        expect(toValueItem(['Alien', '1979-05-25'], 'date')).toEqual({ text: 'Alien', value: '1979-05-25' });
        expect(toValueItem(['Alien', 'old'], 'year')).toEqual({ text: 'Alien | old' });
        expect(toValueItem(['300'], 'number')).toEqual({ text: '300' });
    });

    it('only keeps values that fit the unit', () => {
        const kilometers = changeUnitType(SORT, 'length');
        expect(kilometers.items).toEqual(SORT.items);
        expect(gameSchema.safeParse(gameWith(kilometers)).success).toBe(true);
        const dates = changeUnitType(kilometers, 'date');
        expect(dates.items.every(({ value }) => value === undefined)).toBe(true);
        expect(dates).not.toHaveProperty('unit');
    });

    it('lists its pictures', () => {
        expect(listAssets(gameWith(SORT, LIST))).toEqual(['alien.png']);
    });
});

describe('pairs', () => {
    const MATCH: MatchRound = {
        kind: 'match',
        question: 'Cars',
        pairs: [
            { category: { text: 'Volkswagen' }, value: { text: 'Golf' } },
            { category: { text: 'Volkswagen' }, value: { text: 'Polo', image: 'polo.png' } },
        ],
        categoryBaits: [{ image: 'fiat.png' }],
        valueBaits: [],
    };

    it('can have the same item several times, but baits should be different', () => {
        expect(codesOf(MATCH)).toEqual([]);
        expect(codesOf({ ...MATCH, categoryBaits: [{ text: 'volkswagen' }], valueBaits: [{}] })).toEqual([
            'valueBaitMissing',
            'equalCategoryBait',
        ]);
        expect(codesOf({ ...MATCH, pairs: [...MATCH.pairs, toPair(['Opel'])] })).toEqual(['pairMissing']);
    });

    it('can be pasted', () => {
        const [golf] = MATCH.pairs;
        const added = addPairs([toPair([''])], [toPair(['Volkswagen', 'Golf'])]);
        expect(added).toEqual([golf, { category: {}, value: {} }]);
    });

    it('lists the pictures of both sides and of baits', () => {
        expect(listAssets(gameWith(MATCH))).toEqual(['fiat.png', 'polo.png']);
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
