import { z } from 'zod';
import { baseGameShape } from '@/domain/files/battleFile.ts';
import { inheritanceSchema, roundSettingsShape } from './settings.ts';

/** Structure of the game.json, see docs/spec/file-formats.md. */

export const MIN_ENTRIES = 2;
export const MAX_ENTRIES = 50;

const roundShape = {
    /** Only for the list of rounds in the Creator. */
    shortName: z.string().optional(),
    question: z.string(),
    ...roundSettingsShape,
};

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

const roundSchema = z.discriminatedUnion('kind', [listRoundSchema]);
export type Round = z.infer<typeof roundSchema>;

export const KINDS = ['list'] as const satisfies readonly Round['kind'][];
export type Kind = (typeof KINDS)[number];
export type RoundOf<K extends Kind> = Extract<Round, { kind: K }>;

export const gameSchema = z.object({
    ...baseGameShape,
    inheritance: inheritanceSchema.optional(),
    defaults: z.object({ kind: z.enum(KINDS) }),
    rounds: z.array(roundSchema),
});
export type Game = z.infer<typeof gameSchema>;
