import { z } from 'zod';

export const winConditionSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('firstToReach'), value: z.int().min(1) }),
    z.object({ type: z.literal('bestOf'), value: z.int().min(1) }),
    z.object({ type: z.literal('playAll') }),
]);

export type WinCondition = z.infer<typeof winConditionSchema>;
export type WinConditionType = WinCondition['type'];

/** The points of every player, by player id. */
export type Points = Readonly<Record<string, number>>;

/** How many rounds or games can be played at most. */
export function maxPlayable(condition: WinCondition, total: number): number {
    return condition.type === 'bestOf' ? Math.min(condition.value, total) : total;
}

/**
 * Checks whether a game or battle is over.
 *
 * @param available For every round or game, how many points a single player can get there at most.
 * @param played How many of them have been played.
 * @param losable For every round, how many points a single player can lose there at most.
 */
export function isDecided(
    condition: WinCondition,
    points: Points,
    available: readonly number[],
    played: number,
    losable: readonly number[] = [],
): boolean {
    const playable = maxPlayable(condition, available.length);
    if (played >= playable) return true;

    const [first = 0, second] = Object.values(points).sort((a, b) => b - a);
    switch (condition.type) {
        case 'firstToReach':
            return first >= condition.value;
        case 'bestOf': {
            // Someone playing alone has nobody to be uncatchable for, so everything is played.
            if (second === undefined) return false;
            const sumOfRest = (values: readonly number[]) =>
                values.slice(played, playable).reduce((sum, value) => sum + value, 0);
            return first - second > sumOfRest(available) + sumOfRest(losable);
        }
        case 'playAll':
            return false;
    }
}

export function findLeaders(points: Points): string[] {
    const best = Math.max(...Object.values(points));
    return Object.keys(points).filter((id) => points[id] === best);
}

/** Whether a `bestOf` value is higher than the number of rounds or games that exist. */
export function isMoreThanExists(condition: WinCondition, total: number): boolean {
    return condition.type === 'bestOf' && condition.value > total;
}

/** Whether a `firstToReach` value is higher than what a single player can get in total. */
export function isUnreachable(condition: WinCondition, available: readonly number[]): boolean {
    return (
        condition.type === 'firstToReach' &&
        condition.value > available.reduce((sum, value) => sum + value, 0)
    );
}
