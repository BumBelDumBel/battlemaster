import { z } from 'zod';

/** What the host can filter by. */
export const LOG_KINDS = ['battle', 'game', 'round', 'points', 'players', 'media', 'timer'] as const;
export type LogKind = (typeof LOG_KINDS)[number];

const valuesSchema = z.record(z.string(), z.union([z.string(), z.number()]));
export type LogValues = z.infer<typeof valuesSchema>;

/** Something that has happened in a battle. It contains no finished text, so that it can be translated. */
export const logEntrySchema = z.object({
    /** Time of the host in milliseconds. */
    time: z.number(),
    /** The position of the game in the battle. Missing in the lobby. */
    game: z.int().min(0).optional(),
    /** The position of the round in the game, with tiebreakers after the regular rounds. Missing between rounds. */
    round: z.int().min(0).optional(),
    kind: z.enum(LOG_KINDS),
    /** Key of the text. */
    code: z.string(),
    /** If the text belongs to a game and not to the app. */
    gameType: z.string().optional(),
    /** The names of the players it is about. They are unique, and never change during a battle. */
    players: z.array(z.string()).optional(),
    /** For the text. */
    values: valuesSchema.optional(),
});
export type LogEntry = z.infer<typeof logEntrySchema>;
