import { describe, expect, it } from 'vitest';
import { canPlayRound, poolPositionOf, poolReach, questionsOf } from './pool.ts';
import type { RapidEnd, RapidRound } from './schema.ts';
import { gameOf } from './testing.ts';

const questions = (count: number, name: string) =>
    Array.from({ length: count }, (_, index) => ({ text: `${name}${index}`, answer: true }));
const round = (own: number, end: RapidEnd): RapidRound => ({
    kind: 'rapid',
    questions: questions(own, 'own'),
    end,
});
const gameWith = (pool: number, ...rounds: RapidRound[]) =>
    gameOf(rounds, { pool: { rapidQuestions: questions(pool, 'shared') } });
const textsOf = (own: RapidRound, poolStart = 0, skipped = 0) =>
    questionsOf(gameWith(4, own), own, { poolStart, skipped }).map(({ text }) => text);

describe('the questions of a round', () => {
    it('are its own ones, and then those of the shared list', () => {
        expect(textsOf(round(1, { type: 'round' }))).toEqual(['own0']);
        expect(textsOf(round(1, { type: 'pool' }), 2)).toEqual(['own0', 'shared2', 'shared3']);
        expect(textsOf(round(1, { type: 'pool', max: 2 }), 1)).toEqual(['own0', 'shared1', 'shared2']);
    });

    it('have the same number if shared ones are skipped', () => {
        // The first one is an own question, so only one of the shared list is missing.
        expect(textsOf(round(1, { type: 'pool', max: 1 }), 0, 2)).toEqual(['own0', 'shared0', 'shared1']);
    });
});

describe('a round', () => {
    it('can only be played if something is left for it', () => {
        const game = gameWith(4, round(0, { type: 'pool' }), round(1, { type: 'pool' }));
        expect(canPlayRound(game, 0, null)).toBe(true);
        expect(canPlayRound(game, 0, { poolPosition: 3 })).toBe(true);
        expect(canPlayRound(game, 0, { poolPosition: 4 })).toBe(false);
        expect(canPlayRound(game, 1, { poolPosition: 4 })).toBe(true);
    });

    it('starts at the beginning if the position is unknown', () => {
        expect(poolPositionOf(null)).toBe(0);
        expect(poolPositionOf({ poolPosition: -1 })).toBe(0);
        expect(poolPositionOf({ poolPosition: 7 })).toBe(7);
    });
});

describe('how far the shared list reaches', () => {
    it('counts all regular rounds that use it', () => {
        const pool = round(0, { type: 'pool' });
        expect(poolReach(gameWith(40, pool, pool, pool, pool, round(1, { type: 'round' })))).toEqual({
            questions: 40,
            rounds: 4,
            each: 10,
            isShort: false,
        });
        expect(poolReach(gameWith(39, pool, pool, pool, pool))).toMatchObject({ each: 9, isShort: true });
        expect(poolReach(gameWith(40, round(1, { type: 'round' })))).toBeNull();
    });

    it('reserves what limited rounds can use', () => {
        const limited = round(1, { type: 'pool', max: 5 });
        expect(poolReach(gameWith(20, limited, round(0, { type: 'pool' })))).toMatchObject({
            rounds: 1,
            each: 15,
            isShort: false,
        });
        expect(poolReach(gameWith(9, limited, limited))).toMatchObject({ rounds: 2, isShort: true });
        expect(poolReach(gameWith(10, limited, limited))).toMatchObject({ isShort: false });
        expect(poolReach(gameWith(90, limited, limited))).toMatchObject({ each: 5 });
    });
});
