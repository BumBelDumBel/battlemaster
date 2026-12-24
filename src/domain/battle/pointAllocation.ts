import { z } from 'zod';

export const pointAllocationSchema = z.enum(['constant', 'linear']);

export type PointAllocation = z.infer<typeof pointAllocationSchema>;

/** The battle points for winning the game at the given position. */
export function battlePointsFor(allocation: PointAllocation, gameIndex: number): number {
    return allocation === 'linear' ? gameIndex + 1 : 1;
}
