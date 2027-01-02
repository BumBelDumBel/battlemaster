import { z } from 'zod';

/**
 * The complete state of a battle, as it is sent to a player after every change. It must never contain
 * anything that this player is not supposed to know yet.
 */

const playerSchema = z.object({
    /** The public id. The secret id of other players is never sent. */
    id: z.string(),
    name: z.string(),
    connected: z.boolean(),
    fileLoaded: z.boolean(),
    ready: z.boolean(),
    roundPoints: z.number(),
    battlePoints: z.number(),
});

const finishedGameSchema = z.object({
    name: z.string(),
    winners: z.array(z.string()),
    battlePoints: z.number(),
});

export const battleViewSchema = z.object({
    phase: z.enum(['lobby', 'announcement', 'intro', 'round', 'gameResults', 'battleResults']),
    /** Public id of the player who receives this. Null for the host. */
    you: z.string().nullable(),
    battleName: z.string(),
    hostName: z.string(),
    players: z.array(playerSchema),
    /** Null in the lobby of a new battle. */
    game: z
        .object({
            index: z.number(),
            /** The game is only played because the battle was tied. */
            isTiebreaker: z.boolean(),
            name: z.string(),
            /** The position in the file, which identifies the round. */
            roundIndex: z.number(),
            /** What everyone sees, starting with 1. Skipped rounds do not count. */
            roundNumber: z.number(),
            /** Without the tiebreaker rounds, and without skipped ones. */
            roundCount: z.number(),
            /** The position among the tiebreaker rounds, or null in a regular round. */
            tiebreakerIndex: z.number().nullable(),
            gamesLeft: z.number(),
            /** Whether round points can fall below 0. */
            negativePoints: z.boolean(),
        })
        .nullable(),
    /** Belongs to the module of the game. */
    round: z.unknown(),
    roundFinished: z.boolean(),
    /** Who could win next: the game during a round, or the battle before the first round of a game. */
    matchPoint: z.array(z.string()),
    /** The host has to decide a tie. */
    tied: z.array(z.string()),
    finishedGames: z.array(finishedGameSchema),
    winners: z.array(z.string()),
    resumed: z.boolean(),
});

export type BattleView = z.infer<typeof battleViewSchema>;
export type PlayerInfo = z.infer<typeof playerSchema>;
export type FinishedGameInfo = z.infer<typeof finishedGameSchema>;
