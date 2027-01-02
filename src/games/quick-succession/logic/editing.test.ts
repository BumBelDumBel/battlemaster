import { describe, expect, it } from 'vitest';
import { en } from '../texts/en.ts';
import { rules } from '../ui/rules.ts';
import {
    addLiarItems,
    addRapidQuestions,
    changeKind,
    createGame,
    createRound,
    findProblems,
    listAssets,
    roundLabel,
    toLiarItem,
    toRapidQuestion,
    withoutSetting,
    withOwnSetting,
    withPool,
} from './editing.ts';
import { ROUND_EVENTS } from './log.ts';
import { gameSchema, KINDS, type Game, type LiarRound, type RapidRound, type Round } from './schema.ts';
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
        expect(codesOf(createRound({ defaults: { kind: 'liar' } }))).toEqual([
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

const RAPID: RapidRound = {
    kind: 'rapid',
    questions: [{ text: 'Penguins can fly', image: 'penguin.png', answer: false }],
    end: { type: 'round' },
};
const ONLY_POOL: RapidRound = { kind: 'rapid', questions: [], end: { type: 'pool' } };
const poolWith = (count: number) => ({
    rapidQuestions: Array.from({ length: count }, (_, index) => ({ text: `Shared ${index}`, answer: true })),
});

describe('Rapid fire', () => {
    it('needs questions with an answer, either own ones or shared ones', () => {
        expect(codesOf(RAPID)).toEqual([]);
        expect(codesOf({ ...RAPID, questions: [] })).toEqual(['noQuestions']);
        expect(codesOf({ ...RAPID, questions: [{ text: 'A' }, { answer: true }] })).toEqual([
            'questionMissing',
            'answerMissing',
        ]);
        expect(codesOf({ ...RAPID, questions: [...RAPID.questions, ...RAPID.questions] })).toEqual([
            'equalQuestions',
        ]);
        expect(codesOf(ONLY_POOL)).toEqual(['nothingToPlay']);
        expect(codesOf({ ...RAPID, end: { type: 'pool' } })).toEqual([]);
        expect(findProblems({ ...gameWith(ONLY_POOL), pool: poolWith(10) })).toEqual([]);
    });

    it('warns if the shared list is short, and about tiebreakers that only have shared questions', () => {
        expect(findProblems({ ...gameWith(ONLY_POOL, ONLY_POOL), pool: poolWith(19) })).toEqual([
            { code: 'poolShort', roundIndex: null, field: 'pool', unfilled: false, severity: 'warning' },
        ]);
        const tied = { ...gameWith(ONLY_POOL, ONLY_POOL), tiebreakerCount: 1, pool: poolWith(19) };
        expect(findProblems(tied)).toMatchObject([{ code: 'tiebreakerOnPool', roundIndex: 1 }]);
        const unfinished = { ...gameWith(RAPID), pool: { rapidQuestions: [{ text: 'A' }] } };
        expect(findProblems(unfinished)).toMatchObject([
            { code: 'answerMissing', roundIndex: null, field: 'pool' },
        ]);
    });

    it('can be pasted', () => {
        expect(toRapidQuestion(['The sun is a star', 'True'])).toEqual({
            text: 'The sun is a star',
            answer: true,
        });
        expect(toRapidQuestion(['Sharks are mammals', 'false'])).toMatchObject({ answer: false });
        expect(toRapidQuestion(['A', 'B'])).toEqual({ text: 'A | B' });
        expect(addRapidQuestions([{}, { text: 'A' }], [{ text: 'B' }, { text: 'C' }], 2)).toEqual([
            { text: 'A' },
            { text: 'B' },
        ]);
    });

    it('only has a shared list if something is in it', () => {
        const filled = withPool(gameWith(), [{ text: 'A' }]);
        expect(filled.pool).toEqual({ rapidQuestions: [{ text: 'A' }] });
        expect(withPool(filled, [])).toEqual(gameWith());
    });

    it('has pictures in the rounds and in the shared list', () => {
        const pool = { rapidQuestions: [{ image: 'sun.png', answer: true }] };
        expect(listAssets({ ...gameWith(RAPID, LIAR), pool })).toEqual([
            'sun.png',
            'penguin.png',
            'paris.png',
        ]);
        expect(roundLabel(RAPID)).toBe('Penguins can fly');
        expect(roundLabel(ONLY_POOL)).toBe('');
    });

    it('only keeps the name when the kind changes', () => {
        expect(changeKind({ ...LIAR, shortName: 'Cities' }, 'rapid')).toEqual({
            ...ONLY_POOL,
            shortName: 'Cities',
        });
        expect(changeKind(RAPID, 'rapid')).toBe(RAPID);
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
        expect(rules(gameWith(RAPID))).toEqual(['rapid', 'rapid_immediately', 'strikes1']);
        expect(rules(gameWith(RAPID, { ...RAPID, strikes: 2, answering: 'untilTime' }))).toEqual([
            'rapid',
            'strikesVary',
        ]);
    });
});
