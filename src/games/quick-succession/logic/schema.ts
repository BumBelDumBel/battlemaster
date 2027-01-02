import { z } from 'zod';
import { baseGameShape } from '@/domain/files/battleFile.ts';
import { itemShape } from '@/domain/items.ts';
import { UNIT_TYPES } from '@/domain/numbers/units.ts';
import { hasFittingUnit } from '@/domain/numbers/unitValues.ts';
import { valueItemSchema } from '@/domain/numbers/valueItems.ts';
import {
    higherLowerSettingsShape,
    inheritanceSchema,
    liarSettingsShape,
    rapidSettingsShape,
} from './settings.ts';

/** Structure of the game.json, see docs/spec/file-formats.md. */

export const MIN_LIAR_ITEMS = 2;
export const MAX_LIAR_ITEMS = 30;

const roundShape = {
    /** Only for the list of rounds in the Creator. */
    shortName: z.string().optional(),
};

export const MAX_OWN_QUESTIONS = 100;
export const MAX_POOL_QUESTIONS = 500;

const rapidQuestionSchema = z.object({
    ...itemShape,
    /** Whether the statement is true. Missing as long as the round is unfinished. */
    answer: z.boolean().optional(),
});
export type RapidQuestion = z.infer<typeof rapidQuestionSchema>;

/** What happens after the last question of the round itself. */
const endSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('round') }),
    z.object({
        type: z.literal('pool'),
        /** At most so many questions of the shared list. */
        max: z.int().min(1).max(MAX_POOL_QUESTIONS).optional(),
    }),
]);
export type RapidEnd = z.infer<typeof endSchema>;

const rapidRoundSchema = z.object({
    kind: z.literal('rapid'),
    ...roundShape,
    ...rapidSettingsShape,
    /** They are played before those of the shared list. */
    questions: z.array(rapidQuestionSchema).max(MAX_OWN_QUESTIONS),
    end: endSchema,
});
export type RapidRound = z.infer<typeof rapidRoundSchema>;

const liarItemSchema = z.object({
    ...itemShape,
    /** Does not fit the statement. */
    liar: z.literal(true).optional(),
});
export type LiarItem = z.infer<typeof liarItemSchema>;

const liarRoundSchema = z.object({
    kind: z.literal('liar'),
    ...roundShape,
    statement: z.string(),
    ...liarSettingsShape,
    items: z.array(liarItemSchema).min(MIN_LIAR_ITEMS).max(MAX_LIAR_ITEMS),
});
export type LiarRound = z.infer<typeof liarRoundSchema>;

export const MIN_COMPARED_ITEMS = 3;
export const MAX_COMPARED_ITEMS = 50;

const higherLowerRoundSchema = z
    .object({
        kind: z.literal('higherLower'),
        ...roundShape,
        question: z.string(),
        ...higherLowerSettingsShape,
        unitType: z.enum(UNIT_TYPES),
        unit: z.string().optional(),
        /** The texts of both buttons, if they are not "Higher" and "Lower". */
        higherLabel: z.string().optional(),
        lowerLabel: z.string().optional(),
        /** Each one is compared with the one before. */
        items: z.array(valueItemSchema).min(MIN_COMPARED_ITEMS).max(MAX_COMPARED_ITEMS),
    })
    .refine(hasFittingUnit, { path: ['unit'] });
export type HigherLowerRound = z.infer<typeof higherLowerRoundSchema>;

const roundSchema = z.discriminatedUnion('kind', [rapidRoundSchema, liarRoundSchema, higherLowerRoundSchema]);
export type Round = z.infer<typeof roundSchema>;

export const KINDS = ['rapid', 'liar', 'higherLower'] as const satisfies readonly Round['kind'][];
export type Kind = (typeof KINDS)[number];
export type RoundOf<K extends Kind> = Extract<Round, { kind: K }>;

const poolSchema = z.object({
    /** Used by all rounds of the kind `rapid` that want to, one after another. */
    rapidQuestions: z.array(rapidQuestionSchema).max(MAX_POOL_QUESTIONS).optional(),
});

export const gameSchema = z.object({
    ...baseGameShape,
    pool: poolSchema.optional(),
    inheritance: inheritanceSchema.optional(),
    defaults: z.object({ kind: z.enum(KINDS) }),
    rounds: z.array(roundSchema),
});
export type Game = z.infer<typeof gameSchema>;
