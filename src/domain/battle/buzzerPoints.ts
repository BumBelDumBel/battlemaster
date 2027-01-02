import { z } from 'zod';
import type { Points } from './winCondition.ts';

/** What a round is worth, and what happens to the points after a wrong answer. */

export const MAX_POINTS = 100;
export const pointsSchema = z.int().min(0).max(MAX_POINTS);

export const WRONG_EFFECTS = ['none', 'lose', 'others'] as const;

export const buzzerPointsSchema = z.object({
    correct: pointsSchema,
    /** Whether whoever is wrong loses points, or all others get them. */
    wrongEffect: z.enum(WRONG_EFFECTS),
    wrong: pointsSchema,
});
export type BuzzerPoints = z.infer<typeof buzzerPointsSchema>;

/** Without everyone whose points do not change. Null if nothing changes at all. */
export function onlyChanges(points: Points): Points | null {
    const changes = Object.entries(points).filter(([, value]) => value !== 0);
    return changes.length > 0 ? Object.fromEntries(changes) : null;
}

interface WrongAnswer {
    points: Omit<BuzzerPoints, 'correct'>;
    playerId: string;
    /** Everyone who takes part. */
    playerIds: readonly string[];
    roundPoints: Points;
    /** Otherwise, nobody can lose more than they have. */
    negativePoints: boolean;
}

/** How the points change after a wrong answer, or null if they do not. */
export function pointsForWrong({
    points: { wrong, wrongEffect },
    playerId,
    playerIds,
    roundPoints,
    negativePoints,
}: WrongAnswer): Points | null {
    switch (wrongEffect) {
        case 'none':
            return null;
        case 'lose': {
            const loss = negativePoints ? wrong : Math.min(wrong, roundPoints[playerId] ?? 0);
            return onlyChanges({ [playerId]: -loss });
        }
        case 'others': {
            const others = playerIds.filter((id) => id !== playerId);
            return onlyChanges(Object.fromEntries(others.map((id) => [id, wrong])));
        }
    }
}
