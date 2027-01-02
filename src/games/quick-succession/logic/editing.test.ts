import { describe, expect, it } from 'vitest';
import { en } from '../texts/en.ts';
import { rules } from '../ui/rules.ts';
import {
    addLiarItems,
    createGame,
    createRound,
    findProblems,
    listAssets,
    roundLabel,
    toLiarItem,
    withoutSetting,
    withOwnSetting,
} from './editing.ts';
import { ROUND_EVENTS } from './log.ts';
import { gameSchema, KINDS, type Game, type LiarRound, type Round } from './schema.ts';
import { resolveSettings } from './settings.ts';

const gameWith = (...rounds: Round[]): Game => ({ ...createGame('Test'), rounds });
const codesOf = (...rounds: Round[]) => findProblems(gameWith(...rounds)).map(({ code }) => code);

const LIAR: LiarRound = {
    kind: 'liar',
    statement: 'I am a capital city',
    items: [
        { text: 'Paris', image: 'paris.png' },
        { text: 'Sydney', liar: true },
    ],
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

describe("Who's a liar?", () => {
    it('needs a statement and items, and should have a liar', () => {
        expect(codesOf(LIAR)).toEqual([]);
        expect(codesOf(createRound(createGame('Test')))).toEqual([
            'statementMissing',
            'itemMissing',
            'noLiar',
        ]);
        expect(codesOf({ ...LIAR, items: [{ text: 'Paris' }, { text: 'paris ' }] })).toEqual([
            'equalItems',
            'noLiar',
        ]);
    });

    it('can be pasted', () => {
        expect(toLiarItem(['Sydney', 'Liar'])).toEqual({ text: 'Sydney', liar: true });
        expect(toLiarItem(['Paris'])).toEqual({ text: 'Paris' });
        // Only an addition is a mark.
        expect(toLiarItem(['liar'])).toEqual({ text: 'liar' });
        expect(addLiarItems([{}, { text: 'Rome' }, {}], [{ text: 'Paris' }])).toEqual([
            { text: 'Rome' },
            { text: 'Paris' },
        ]);
    });

    it('has a name and pictures', () => {
        expect(roundLabel(LIAR)).toBe('I am a capital city');
        expect(roundLabel({ ...LIAR, shortName: 'Cities' })).toBe('Cities');
        expect(listAssets(gameWith(LIAR))).toEqual(['paris.png']);
    });
});

describe('settings', () => {
    it('are own values, those of the game, or the standard', () => {
        const game: Game = { ...gameWith(LIAR), inheritance: { liar: { seconds: 7 } } };
        expect(resolveSettings(game, LIAR)).toEqual({
            seconds: 7,
            points: { correct: 1, wrongEffect: 'others', wrong: 1 },
        });
        const own = withOwnSetting(game, LIAR, 'seconds');
        expect(own).toEqual({ ...LIAR, seconds: 7 });
        expect(withoutSetting(own, 'seconds')).toEqual(LIAR);
        expect(resolveSettings(game, { ...LIAR, seconds: 20 }).seconds).toBe(20);
    });
});

describe('texts', () => {
    it('exist for every event of the log', () => {
        for (const event of ROUND_EVENTS) expect(en.log).toHaveProperty(event);
    });

    it('only explain what occurs in the game', () => {
        const lose = { correct: 1, wrongEffect: 'lose', wrong: 1 } as const;
        expect(rules(gameWith())).toEqual([]);
        expect(rules(gameWith(LIAR))).toEqual(['liar', 'liar_others']);
        expect(rules(gameWith({ ...LIAR, points: lose }))).toEqual(['liar', 'liar_lose']);
        expect(rules(gameWith(LIAR, { ...LIAR, points: lose }))).toEqual(['liar']);
    });
});
