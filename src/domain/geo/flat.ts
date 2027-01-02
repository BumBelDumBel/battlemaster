import { z } from 'zod';

/**
 * Places and areas on a picture, and how far they are apart. All positions are relative to its width and height,
 * so that the size of the file does not matter. Distances are relative to its longer side.
 */

const shareSchema = z.number().min(0).max(1);

/** From the top left corner. */
export const spotSchema = z.object({ x: shareSchema, y: shareSchema });
export type Spot = z.infer<typeof spotSchema>;

export const MIN_CORNERS = 3;
const MAX_CORNERS = 500;
const MAX_OUTLINES = 50;

/** What players have to find on a picture. */
export const spotTargetSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('point'),
        ...spotSchema.shape,
        /** Everything inside is a hit. */
        radius: z.number().positive().max(1).optional(),
        name: z.string().optional(),
    }),
    z.object({
        type: z.literal('area'),
        /** Each one is closed, without repeating the first corner. */
        outlines: z.array(z.array(spotSchema).min(MIN_CORNERS).max(MAX_CORNERS)).min(1).max(MAX_OUTLINES),
        name: z.string().optional(),
    }),
]);
export type SpotTarget = z.infer<typeof spotTargetSchema>;

/** Width divided by height. */
export type Ratio = number;

/** The width and height of a picture with the longer side 1. */
export function sidesOf(ratio: Ratio): { width: number; height: number } {
    return ratio >= 1 ? { width: 1, height: 1 / ratio } : { width: ratio, height: 1 };
}

function spotDistance(a: Spot, b: Spot, ratio: Ratio): number {
    const { width, height } = sidesOf(ratio);
    return Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
}

/** The closest point of a straight line between two corners. */
function closestOnLine(spot: Spot, start: Spot, end: Spot, ratio: Ratio): Spot {
    const { width, height } = sidesOf(ratio);
    const [dx, dy] = [(end.x - start.x) * width, (end.y - start.y) * height];
    const length = dx * dx + dy * dy;
    if (length === 0) return start;
    const share = ((spot.x - start.x) * width * dx + (spot.y - start.y) * height * dy) / length;
    const limited = Math.min(Math.max(share, 0), 1);
    return { x: start.x + limited * (end.x - start.x), y: start.y + limited * (end.y - start.y) };
}

const edgesOf = (outline: readonly Spot[]) =>
    outline.map((corner, index): [Spot, Spot] => [corner, outline[(index + 1) % outline.length] ?? corner]);

/** Counts how often the outline is crossed on the way to the bottom. */
function isInOutline({ x, y }: Spot, outline: readonly Spot[]): boolean {
    return (
        edgesOf(outline).filter(
            ([a, b]) => a.x > x !== b.x > x && y < a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x),
        ).length %
            2 ===
        1
    );
}

export interface MeasuredSpot {
    /** 0 for a hit. */
    distance: number;
    /** The closest spot that would have been a hit. For a hit, the spot itself. */
    closest: Spot;
}

export function measureToSpot(target: SpotTarget, spot: Spot, ratio: Ratio): MeasuredSpot {
    if (target.type === 'point') {
        const { radius = 0 } = target;
        const center = { x: target.x, y: target.y };
        const full = spotDistance(spot, center, ratio);
        if (full <= radius) return { distance: 0, closest: spot };
        const share = radius / full;
        return {
            distance: full - radius,
            closest: {
                x: center.x + share * (spot.x - center.x),
                y: center.y + share * (spot.y - center.y),
            },
        };
    }
    if (target.outlines.some((outline) => isInOutline(spot, outline))) return { distance: 0, closest: spot };
    return target.outlines
        .flatMap(edgesOf)
        .map(([start, end]) => {
            const closest = closestOnLine(spot, start, end, ratio);
            return { distance: spotDistance(spot, closest, ratio), closest };
        })
        .reduce((best, next) => (next.distance < best.distance ? next : best));
}

/** The longer side of the largest part that can be hit. 0 for a point without a radius. */
export function sizeOfSpot(target: SpotTarget, ratio: Ratio): number {
    if (target.type === 'point') return 2 * (target.radius ?? 0);
    const { width, height } = sidesOf(ratio);
    const lengthOf = (values: number[]) => Math.max(...values) - Math.min(...values);
    return Math.max(
        ...target.outlines.map((outline) =>
            Math.max(
                lengthOf(outline.map(({ x }) => x)) * width,
                lengthOf(outline.map(({ y }) => y)) * height,
            ),
        ),
    );
}

/** The middle of a target, e.g. to turn it into a point. */
export function middleOfSpot(target: SpotTarget): Spot {
    if (target.type === 'point') return { x: target.x, y: target.y };
    const corners = target.outlines[0] ?? [];
    const middle = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
    return { x: middle(corners.map(({ x }) => x)), y: middle(corners.map(({ y }) => y)) };
}

/** Adds a corner to the closest edge of an outline, or returns null if all of them are too far away. */
export function addCorner(
    outlines: readonly (readonly Spot[])[],
    spot: Spot,
    ratio: Ratio,
    reach: number,
): Spot[][] | null {
    let best: { outline: number; index: number; distance: number } | null = null;
    for (const [outline, corners] of outlines.entries()) {
        for (const [index, [start, end]] of edgesOf(corners).entries()) {
            const distance = spotDistance(spot, closestOnLine(spot, start, end, ratio), ratio);
            if (distance <= (best?.distance ?? reach)) best = { outline, index, distance };
        }
    }
    if (!best) return null;
    const { outline, index } = best;
    return outlines.map((corners, position) =>
        position === outline ? corners.toSpliced(index + 1, 0, spot) : [...corners],
    );
}
