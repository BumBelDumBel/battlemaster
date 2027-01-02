import { z } from 'zod';
import { baseGameShape } from '@/domain/files/battleFile.ts';
import { itemSchema, itemShape } from '@/domain/items.ts';
import { UNIT_TYPES } from '@/domain/numbers/units.ts';
import { hasFittingUnit } from '@/domain/numbers/unitValues.ts';
import { inheritanceSchema, roundSettingsShape } from './settings.ts';

/** Structure of the game.json, see docs/spec/file-formats.md. */

export const MIN_ENTRIES = 2;
export const MAX_ENTRIES = 50;
export const MIN_SORT_ITEMS = 3;
export const MAX_SORT_ITEMS = 20;
export const MAX_TIEBREAKER_ITEMS = 10;
export const MIN_PAIRS = 2;
export const MAX_PAIRS = 20;
/** For each side. */
export const MAX_BAITS = 5;

const roundShape = {
    /** Only for the list of rounds in the Creator. */
    shortName: z.string().optional(),
    question: z.string(),
    ...roundSettingsShape,
};

const sortItemSchema = z.object({
    ...itemShape,
    /** A number, or a date as `YYYY-MM-DD`. Missing as long as the round is unfinished. */
    value: z.union([z.number(), z.iso.date()]).optional(),
});
export type SortItem = z.infer<typeof sortItemSchema>;

export const DIRECTIONS = ['ascending', 'descending'] as const;
/** One after another, or all of them can be chosen. */
export const RELEASES = ['oneByOne', 'allAtOnce'] as const;

const tiebreakerSchema = z.object({
    release: z.enum(RELEASES),
    items: z.array(sortItemSchema).min(1).max(MAX_TIEBREAKER_ITEMS),
});

const sortRoundSchema = z
    .object({
        kind: z.literal('sort'),
        ...roundShape,
        unitType: z.enum(UNIT_TYPES),
        unit: z.string().optional(),
        direction: z.enum(DIRECTIONS),
        /** What the ends of the list mean. */
        startLabel: z.string().optional(),
        endLabel: z.string().optional(),
        /** The position of the item that is in the list from the beginning. */
        reference: z.int().min(0),
        items: z.array(sortItemSchema).min(MIN_SORT_ITEMS).max(MAX_SORT_ITEMS),
        /** Only played if several players are still in after all items. */
        tiebreaker: tiebreakerSchema.optional(),
    })
    .refine(hasFittingUnit, { path: ['unit'] })
    .refine(({ reference, items }) => reference < items.length, { path: ['reference'] });
export type SortRound = z.infer<typeof sortRoundSchema>;

const entrySchema = z.object({
    /** Other names are separated by `|`. They are only for the search of the host. */
    text: z.string(),
    /** Shown as soon as the round is decided. */
    detail: z.string().optional(),
});
export type Entry = z.infer<typeof entrySchema>;

const listRoundSchema = z.object({
    kind: z.literal('list'),
    ...roundShape,
    /** Whether the order of the entries is a ranking, so that each of them has its place. */
    numbered: z.boolean(),
    entries: z.array(entrySchema).min(MIN_ENTRIES).max(MAX_ENTRIES),
});
export type ListRound = z.infer<typeof listRoundSchema>;

const pairSchema = z.object({ category: itemSchema, value: itemSchema });
export type Pair = z.infer<typeof pairSchema>;

const baitsSchema = z.array(itemSchema).max(MAX_BAITS);

const matchRoundSchema = z.object({
    kind: z.literal('match'),
    ...roundShape,
    /** Headings of both sides. */
    categoryLabel: z.string().optional(),
    valueLabel: z.string().optional(),
    pairs: z.array(pairSchema).min(MIN_PAIRS).max(MAX_PAIRS),
    /** They have no partner. */
    categoryBaits: baitsSchema,
    valueBaits: baitsSchema,
});
export type MatchRound = z.infer<typeof matchRoundSchema>;

const roundSchema = z.discriminatedUnion('kind', [sortRoundSchema, listRoundSchema, matchRoundSchema]);
export type Round = z.infer<typeof roundSchema>;

export const KINDS = ['sort', 'list', 'match'] as const satisfies readonly Round['kind'][];
export type Kind = (typeof KINDS)[number];
export type RoundOf<K extends Kind> = Extract<Round, { kind: K }>;

export const gameSchema = z.object({
    ...baseGameShape,
    inheritance: inheritanceSchema.optional(),
    defaults: z.object({ kind: z.enum(KINDS) }),
    rounds: z.array(roundSchema),
});
export type Game = z.infer<typeof gameSchema>;
