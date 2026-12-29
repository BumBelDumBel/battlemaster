import type { Bounds } from './bounds.ts';
import { withShortEdges, type AreaTarget, type Corner, type Place, type Target } from './targets.ts';
import { angleBetween, EARTH_RADIUS, toPlace, toVector } from './vectors.ts';

/** Outlines and lines on a map, and how to make them simpler. */

/** Turns a longitude by whole circles, so that it is as close as possible to another one. */
export function turnTo(lng: number, other: number): number {
    return lng - 360 * Math.round((lng - other) / 360);
}

/** Without jumps at the date line. */
function connected(places: readonly Place[]): Corner[] {
    let last = places[0]?.lng ?? 0;
    return places.map(({ lat, lng }) => {
        last = turnTo(lng, last);
        return [last, lat];
    });
}

/** The shortest way over the globe, which is a curve on the flat map. */
export function wayBetween(from: Place, to: Place): Corner[] {
    const [a, b] = [toVector(from.lng, from.lat), toVector(to.lng, to.lat)];
    const angle = angleBetween(a, b);
    // There is no single way to the other side of the globe.
    if (angle < 1e-9 || angle > Math.PI - 1e-6) return connected([from, to]);
    const steps = Math.max(2, Math.ceil((angle * 180) / Math.PI));
    const places = Array.from({ length: steps + 1 }, (_, step) => {
        const share = step / steps;
        const [p, q] = [
            Math.sin((1 - share) * angle) / Math.sin(angle),
            Math.sin(share * angle) / Math.sin(angle),
        ];
        return toPlace([p * a[0] + q * b[0], p * a[1] + q * b[1], p * a[2] + q * b[2]]);
    });
    return connected(places);
}

/** With the radius in kilometers. */
export function circleAround({ lat, lng }: Place, radius: number): Corner[] {
    const steps = 96;
    const reach = radius / EARTH_RADIUS;
    const y = (lat * Math.PI) / 180;
    const places = Array.from({ length: steps }, (_, step) => {
        const direction = (2 * Math.PI * step) / steps;
        const sinLat = Math.sin(y) * Math.cos(reach) + Math.cos(y) * Math.sin(reach) * Math.cos(direction);
        const turn = Math.atan2(
            Math.sin(direction) * Math.sin(reach) * Math.cos(y),
            Math.cos(reach) - Math.sin(y) * sinLat,
        );
        return { lat: (Math.asin(sinLat) * 180) / Math.PI, lng: lng + (turn * 180) / Math.PI };
    });
    const ring = connected(places);
    const [first = [lng, lat]] = ring;
    return [...ring, first];
}

/** What a target looks like on a map. Empty for a point without a radius. */
export function outlineOf(target: Target): AreaTarget['polygons'] {
    if (target.type === 'area') return target.polygons;
    return target.radius === undefined ? [] : [[circleAround(target, target.radius)]];
}

/** The smallest section that contains everything, also across the date line. */
export function boundsAround(corners: readonly Corner[]): Bounds {
    const lngs = corners.map(([lng]) => turnTo(lng, 0)).sort((a, b) => a - b);
    const lats = corners.map(([, lat]) => lat);
    let west = lngs[0] ?? 0;
    let widest = west + 360 - (lngs.at(-1) ?? 0);
    for (let i = 1; i < lngs.length; i++) {
        const lng = lngs[i] ?? 0;
        const gap = lng - (lngs[i - 1] ?? 0);
        if (gap > widest) [widest, west] = [gap, lng];
    }
    return {
        west,
        east: west + 360 - widest,
        south: lats.reduce((a, b) => Math.min(a, b), 90),
        north: lats.reduce((a, b) => Math.max(a, b), -90),
    };
}

// ---- Simpler outlines ----

/** About 11 meters. */
const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** How far a corner is away from the straight line between two others, in degrees at the equator. */
function offLine([x, y]: Corner, [x1, y1]: Corner, [x2, y2]: Corner): number {
    const scale = Math.cos((y1 * Math.PI) / 180);
    const [dx, dy] = [(x2 - x1) * scale, y2 - y1];
    const [px, py] = [(x - x1) * scale, y - y1];
    const length = dx * dx + dy * dy;
    const share = length === 0 ? 0 : Math.min(Math.max((px * dx + py * dy) / length, 0), 1);
    return Math.hypot(px - share * dx, py - share * dy);
}

/** Leaves out all corners that hardly change the outline (Ramer-Douglas-Peucker). */
function simplifyRing(ring: readonly Corner[], tolerance: number): Corner[] {
    const [start] = ring;
    if (!start || ring.length < 4) return [];
    // An outline ends where it starts, so it is split at the corner that is furthest away.
    let far = 0;
    let farthest = -1;
    ring.forEach((corner, index) => {
        const distance = offLine(corner, start, start);
        if (distance > farthest) [farthest, far] = [distance, index];
    });
    const keeps = new Set([0, far, ring.length - 1]);
    const open: [number, number][] = [
        [0, far],
        [far, ring.length - 1],
    ];
    for (let part = open.pop(); part; part = open.pop()) {
        const [from, to] = part;
        const [a, b] = [ring[from], ring[to]];
        if (!a || !b) continue;
        let worst = tolerance;
        let split = -1;
        for (let i = from + 1; i < to; i++) {
            const corner = ring[i];
            const distance = corner ? offLine(corner, a, b) : 0;
            if (distance > worst) [worst, split] = [distance, i];
        }
        if (split < 0) continue;
        keeps.add(split);
        open.push([from, split], [split, to]);
    }
    return ring.filter((_, index) => keeps.has(index));
}

export const MAX_CORNERS = 2000;

/** An outline that is small enough for a battle file. Tiny islands are left out if there are too many. */
export function simplify(polygons: AreaTarget['polygons'], maxCorners = MAX_CORNERS): AreaTarget['polygons'] {
    let simple: AreaTarget['polygons'];
    for (let tolerance = 0.0005; ; tolerance *= 1.5) {
        simple = polygons.flatMap((rings) => {
            const [outline = [], ...holes] = rings.map((ring) => simplifyRing(ring, tolerance));
            return outline.length < 4 ? [] : [[outline, ...holes.filter((hole) => hole.length >= 4)]];
        });
        const count = simple.flat().reduce((sum, ring) => sum + ring.length, 0);
        if (count <= maxCorners) break;
    }
    // Something tiny as a whole, e.g. a building, is as exact as possible instead.
    if (simple.length === 0) simple = polygons.slice(0, 1).map((rings) => rings.slice(0, 1));
    return simple.map((rings) =>
        rings.map((ring) => withShortEdges(ring).map(([x, y]): Corner => [round(x), round(y)])),
    );
}

// ---- Shapes drawn by hand ----

export const MIN_DRAWN = 3;
/** With more, an outline was not drawn by hand. */
const MAX_DRAWN = 60;

function areCrossing(a: Corner, b: Corner, c: Corner, d: Corner): boolean {
    const side = (p: Corner, q: Corner, r: Corner) =>
        Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
}

/** Of a closed shape, given without repeating the first corner. */
export function hasCrossingEdges(corners: readonly Corner[]): boolean {
    const edges = corners.map((corner, index): [Corner, Corner] => [
        corner,
        corners[(index + 1) % corners.length] ?? corner,
    ]);
    return edges.some(([a, b], i) =>
        edges.some(([c, d], j) => {
            const areNeighbors = j <= i + 1 || (i === 0 && j === edges.length - 1);
            return !areNeighbors && areCrossing(a, b, c, d);
        }),
    );
}

export function areaOfDrawn(corners: readonly Corner[]): AreaTarget['polygons'] {
    const [first] = corners;
    return first ? simplify([[[...corners, first]]]) : [];
}

/** The corners of a shape that was drawn by hand, or null if it is something else. */
export function drawnCorners({ polygons, source }: AreaTarget): Corner[] | null {
    const [rings, ...others] = polygons;
    const [outline, ...holes] = rings ?? [];
    if (!outline || others.length > 0 || holes.length > 0 || source) return null;
    const corners = simplifyRing(outline, 0.0004).slice(0, -1);
    return corners.length >= MIN_DRAWN && corners.length <= MAX_DRAWN ? corners : null;
}

/** Adds a corner to the edge that is closest to it. */
export function insertCorner(corners: readonly Corner[], [lng, lat]: Corner): Corner[] {
    const added: Corner = [turnTo(lng, corners[0]?.[0] ?? lng), lat];
    let best = corners.length;
    let closest = Infinity;
    corners.forEach((corner, index) => {
        const next = corners[(index + 1) % corners.length] ?? corner;
        const distance = offLine(added, corner, next);
        if (distance < closest) [closest, best] = [distance, index + 1];
    });
    return corners.toSpliced(best, 0, added);
}
