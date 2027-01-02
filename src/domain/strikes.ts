import { z } from 'zod';

/** Whoever makes too many mistakes is out, and the last one standing wins the round. */

export const STRIKE_COUNTS = [1, 2, 3] as const;
export const strikeCountSchema = z.literal(STRIKE_COUNTS);
/** With how many strikes a player is out. */
export type StrikeCount = z.infer<typeof strikeCountSchema>;

/** Who gets the points if nothing is left to play, and several players are still in. */
export const NOTHING_LEFT = ['nobody', 'everyone', 'fewestStrikes'] as const;
export const nothingLeftSchema = z.enum(NOTHING_LEFT);
export type NothingLeft = z.infer<typeof nothingLeftSchema>;

/** By player id. Whoever is missing has none. */
export const strikesSchema = z.record(z.string(), z.int().min(0));
export type Strikes = Readonly<z.infer<typeof strikesSchema>>;

export const strikesOf = (strikes: Strikes, playerId: string): number => strikes[playerId] ?? 0;

export function isOut(strikes: Strikes, playerId: string, limit: number): boolean {
    return strikesOf(strikes, playerId) >= limit;
}

/** Everyone who is still in, in the given order. */
export function playersLeft(strikes: Strikes, playerIds: readonly string[], limit: number): string[] {
    return playerIds.filter((id) => !isOut(strikes, id, limit));
}

/** Nobody can have more strikes than are needed to be out. */
export function addStrike(strikes: Strikes, playerId: string, limit: number): Strikes {
    return isOut(strikes, playerId, limit)
        ? strikes
        : { ...strikes, [playerId]: strikesOf(strikes, playerId) + 1 };
}

export function takeStrike(strikes: Strikes, playerId: string): Strikes {
    const count = strikesOf(strikes, playerId);
    return count === 0 ? strikes : { ...strikes, [playerId]: count - 1 };
}

/**
 * For games in which everyone plays at the same time. If all remaining players would be out at once, nobody gets a
 * strike, as nobody can win by everyone failing. Somebody who plays alone is out as usual.
 */
export function addStrikes(
    strikes: Strikes,
    wrongIds: readonly string[],
    playerIds: readonly string[],
    limit: number,
): Strikes {
    const added = wrongIds.reduce((all, id) => addStrike(all, id, limit), strikes);
    const isNobodyLeft = playersLeft(added, playerIds, limit).length === 0;
    return isNobodyLeft && playerIds.length > 1 ? strikes : added;
}

/** Whether nobody has to play anymore. Somebody who plays alone goes on until they are out. */
export function isLastStanding(strikes: Strikes, playerIds: readonly string[], limit: number): boolean {
    return playersLeft(strikes, playerIds, limit).length <= (playerIds.length > 1 ? 1 : 0);
}

interface Standing {
    strikes: Strikes;
    playerIds: readonly string[];
    limit: number;
    /** Whether everything was played. */
    isNothingLeft: boolean;
    nothingLeft: NothingLeft;
}

/** Who gets the points if the round ended now. */
export function strikeWinners({ strikes, playerIds, limit, isNothingLeft, nothingLeft }: Standing): string[] {
    const left = playersLeft(strikes, playerIds, limit);
    if (left.length === 1 && (playerIds.length > 1 || isNothingLeft)) return left;
    if (!isNothingLeft || nothingLeft === 'nobody') return [];
    if (nothingLeft === 'everyone') return left;
    const fewest = Math.min(...left.map((id) => strikesOf(strikes, id)));
    return left.filter((id) => strikesOf(strikes, id) === fewest);
}
