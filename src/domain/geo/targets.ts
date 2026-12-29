import { z } from 'zod';

/** Places and areas on the globe, and how far they are apart. */

/** In degrees. */
export const placeSchema = z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
});
export type Place = z.infer<typeof placeSchema>;

/** Longitude first, as in GeoJSON. Beyond 180 degrees if an outline crosses the date line. */
const positionSchema = z.tuple([z.number().min(-540).max(540), z.number().min(-90).max(90)]);
export type Corner = z.infer<typeof positionSchema>;

/** Half of the circumference of the earth, as nothing is further away. */
const MAX_RADIUS = 20_000;

const detailsShape = {
    name: z.string().optional(),
    /** Where the outline or position is from, if this has to be mentioned. */
    source: z.literal('osm').optional(),
};

/** What players have to find on a map. */
export const targetSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('point'),
        ...placeSchema.shape,
        /** In kilometers. Everything inside is a hit. */
        radius: z.number().positive().max(MAX_RADIUS).optional(),
        ...detailsShape,
    }),
    z.object({
        type: z.literal('area'),
        /** As in GeoJSON: each polygon has an outline and maybe holes, which end where they start. */
        polygons: z.array(z.array(z.array(positionSchema).min(4)).min(1)).min(1),
        ...detailsShape,
    }),
]);
export type Target = z.infer<typeof targetSchema>;
export type AreaTarget = Extract<Target, { type: 'area' }>;

/** The mean radius of the earth in kilometers. */
const EARTH_RADIUS = 6371.0088;

/** A direction from the center of the earth, with the length 1. */
type Vector = readonly [number, number, number];

function toVector(lng: number, lat: number): Vector {
    const [x, y] = [(lng * Math.PI) / 180, (lat * Math.PI) / 180];
    return [Math.cos(y) * Math.cos(x), Math.cos(y) * Math.sin(x), Math.sin(y)];
}

function toPlace([x, y, z]: Vector): Place {
    return {
        lat: (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI,
        lng: (Math.atan2(y, x) * 180) / Math.PI,
    };
}

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
];
const lengthOf = (a: Vector) => Math.hypot(...a);

/** In radians. Also exact for places that are very close to each other. */
const angleBetween = (a: Vector, b: Vector) => Math.atan2(lengthOf(cross(a, b)), dot(a, b));

/** The shortest way over the surface of the earth, in kilometers. */
export function distanceBetween(a: Place, b: Place): number {
    return angleBetween(toVector(a.lng, a.lat), toVector(b.lng, b.lat)) * EARTH_RADIUS;
}

/** The closest point of the shortest way between two corners. */
function closestOnEdge(point: Vector, start: Vector, end: Vector): Vector {
    const normal = cross(start, end);
    const length = lengthOf(normal);
    // Both corners are in the same place.
    if (length < 1e-12) return start;
    const height = dot(point, normal) / length ** 2;
    const foot: Vector = [
        point[0] - height * normal[0],
        point[1] - height * normal[1],
        point[2] - height * normal[2],
    ];
    const isBetween = dot(cross(start, foot), normal) >= 0 && dot(cross(foot, end), normal) >= 0;
    const footLength = lengthOf(foot);
    if (isBetween && footLength > 1e-12) {
        return [foot[0] / footLength, foot[1] / footLength, foot[2] / footLength];
    }
    return dot(point, start) >= dot(point, end) ? start : end;
}

/** Counts how often the outline is crossed on the way to the north. */
function isInRing(lng: number, lat: number, ring: readonly Corner[]): boolean {
    let isIn = false;
    for (let i = 1; i < ring.length; i++) {
        const [x1, y1] = ring[i - 1] ?? [0, 0];
        const [x2, y2] = ring[i] ?? [0, 0];
        if (x1 > lng !== x2 > lng && lat < y1 + ((y2 - y1) * (lng - x1)) / (x2 - x1)) isIn = !isIn;
    }
    return isIn;
}

export function isInArea({ lng, lat }: Place, { polygons }: Pick<AreaTarget, 'polygons'>): boolean {
    // Outlines that cross the date line continue on the other side.
    return [lng, lng - 360, lng + 360].some((x) =>
        polygons.some(
            ([outline = [], ...holes]) =>
                isInRing(x, lat, outline) && !holes.some((hole) => isInRing(x, lat, hole)),
        ),
    );
}

export interface Measured {
    /** In kilometers. 0 for a hit. */
    distance: number;
    /** The closest place that would have been a hit. For a hit, the place itself. */
    closest: Place;
}

export function measureTo(target: Target, place: Place): Measured {
    const point = toVector(place.lng, place.lat);
    if (target.type === 'point') {
        const center = toVector(target.lng, target.lat);
        const { radius = 0 } = target;
        const angle = angleBetween(center, point);
        const distance = angle * EARTH_RADIUS - radius;
        if (distance <= 0) return { distance: 0, closest: place };
        if (radius === 0) return { distance, closest: { lat: target.lat, lng: target.lng } };
        // On the way from the center to the place.
        const reach = radius / EARTH_RADIUS;
        const [a, b] = [Math.sin(angle - reach) / Math.sin(angle), Math.sin(reach) / Math.sin(angle)];
        return {
            distance,
            closest: toPlace([
                a * center[0] + b * point[0],
                a * center[1] + b * point[1],
                a * center[2] + b * point[2],
            ]),
        };
    }
    if (isInArea(place, target)) return { distance: 0, closest: place };
    let best: Vector = point;
    let closeness = -Infinity;
    for (const ring of target.polygons.flat()) {
        let start: Vector | null = null;
        for (const [lng, lat] of ring) {
            const end = toVector(lng, lat);
            const candidate = closestOnEdge(point, start ?? end, end);
            const candidateCloseness = dot(point, candidate);
            if (candidateCloseness > closeness) {
                closeness = candidateCloseness;
                best = candidate;
            }
            start = end;
        }
    }
    return { distance: angleBetween(point, best) * EARTH_RADIUS, closest: toPlace(best) };
}

/** Longer edges get additional corners, see `withShortEdges`. In degrees. */
const MAX_EDGE = 0.5;

/**
 * A straight line on the flat map is not the shortest way on the globe, e.g. along a circle of latitude like
 * the border of Colorado. With short edges, there is no visible difference.
 */
export function withShortEdges(ring: readonly Corner[]): Corner[] {
    return ring.flatMap((corner, index) => {
        const next = ring[index + 1];
        if (!next) return [corner];
        const [x, y] = corner;
        const [dx, dy] = [next[0] - x, next[1] - y];
        const parts = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / MAX_EDGE));
        return Array.from({ length: parts }, (_, part): Corner => [
            x + (dx * part) / parts,
            y + (dy * part) / parts,
        ]);
    });
}

/** The largest distance between the sides of the target, in kilometers. 0 for a point without a radius. */
export function sizeOf(target: Target): number {
    if (target.type === 'point') return 2 * (target.radius ?? 0);
    const corners = target.polygons.flatMap(([outline = []]) => outline);
    const lngs = corners.map(([lng]) => lng);
    const lats = corners.map(([, lat]) => lat);
    const [south, north] = [Math.min(...lats), Math.max(...lats)];
    const kilometers = (Math.PI / 180) * EARTH_RADIUS;
    const width = (Math.max(...lngs) - Math.min(...lngs)) * Math.cos((((south + north) / 2) * Math.PI) / 180);
    return Math.max(width, north - south) * kilometers;
}
