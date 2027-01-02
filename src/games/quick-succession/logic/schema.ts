import { z } from 'zod';
import { baseGameShape } from '@/domain/files/battleFile.ts';
import { itemShape } from '@/domain/items.ts';
import { inheritanceSchema, liarSettingsShape } from './settings.ts';

/** Structure of the game.json, see docs/spec/file-formats.md. */

export const MIN_LIAR_ITEMS = 2;
export const MAX_LIAR_ITEMS = 30;

const roundShape = {
    /** Only for the list of rounds in the Creator. */
    shortName: z.string().optional(),
};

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

const roundSchema = z.discriminatedUnion('kind', [liarRoundSchema]);
export type Round = z.infer<typeof roundSchema>;

export const KINDS = ['liar'] as const satisfies readonly Round['kind'][];
export type Kind = (typeof KINDS)[number];
export type RoundOf<K extends Kind> = Extract<Round, { kind: K }>;

export const gameSchema = z.object({
    ...baseGameShape,
    inheritance: inheritanceSchema.optional(),
    defaults: z.object({ kind: z.enum(KINDS) }),
    rounds: z.array(roundSchema),
});
export type Game = z.infer<typeof gameSchema>;
