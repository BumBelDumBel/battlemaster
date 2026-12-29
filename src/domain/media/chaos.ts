/**
 * Paths of chaotic systems. They never repeat, but have a typical shape. A position can only be found by going
 * through all steps before it, so they are remembered.
 *
 * Only uses basic arithmetic, whose results are the same in every browser. Otherwise, tiny differences would
 * grow until everyone sees something else.
 */

type Point = readonly [number, number, number];

interface System {
    /** How fast each coordinate changes. */
    change: (point: Point) => Point;
    /** Of the calculation. */
    step: number;
    /** How much time passes in the system per unit of time outside. */
    speed: number;
    /** Until it has reached its typical shape. */
    warmUp: number;
    /** What is shown, roughly from -1 to 1. */
    project: (point: Point) => [number, number];
}

const SYSTEMS = {
    /** Two wings of a butterfly, with unpredictable changes between them. */
    lorenz: {
        change: ([x, y, z]) => [10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z],
        step: 0.005,
        speed: 0.4,
        warmUp: 10,
        project: ([x, , z]) => [x / 20, (z - 25) / 23],
    },
    /** A flat spiral that jumps back towards the center from time to time. */
    roessler: {
        change: ([x, y, z]) => [-y - z, x + 0.2 * y, 0.2 + z * (x - 5.7)],
        step: 0.02,
        speed: 3,
        warmUp: 60,
        project: ([x, y]) => [(x - 1) / 11, (y + 1.5) / 10],
    },
} as const satisfies Record<string, System>;
export type ChaosName = keyof typeof SYSTEMS;

/** Runge-Kutta method of the fourth order. */
function next({ change, step }: System, point: Point): Point {
    const moved = (by: Point, part: number): Point => [
        point[0] + by[0] * part,
        point[1] + by[1] * part,
        point[2] + by[2] * part,
    ];
    const a = change(point);
    const b = change(moved(a, step / 2));
    const c = change(moved(b, step / 2));
    const d = change(moved(c, step));
    const sum = (axis: 0 | 1 | 2) =>
        point[axis] + (step / 6) * (a[axis] + 2 * b[axis] + 2 * c[axis] + d[axis]);
    return [sum(0), sum(1), sum(2)];
}

/** Usually, only a single image is shown at a time. */
const MAX_REMEMBERED = 8;
const remembered = new Map<string, { last: Point; path: [number, number][] }>();

function pathOf(name: ChaosName, seed: number) {
    const key = `${name} ${seed}`;
    const known = remembered.get(key);
    if (known) return known;
    const system = SYSTEMS[name];
    let last: Point = [1 + (seed % 1009) / 1009, 1 + (seed % 2003) / 2003, 1 + (seed % 4001) / 4001];
    for (let time = 0; time < system.warmUp; time += system.step) last = next(system, last);
    const created = { last, path: [system.project(last)] };
    const [oldest] = remembered.keys();
    if (remembered.size >= MAX_REMEMBERED && oldest !== undefined) remembered.delete(oldest);
    remembered.set(key, created);
    return created;
}

const limit = (value: number) => Math.min(1, Math.max(-1, value));

/** Two coordinates from -1 to 1. */
export function chaosAt(name: ChaosName, time: number, seed: number): [number, number] {
    const system = SYSTEMS[name];
    const found = pathOf(name, seed);
    const steps = (time * system.speed) / system.step;
    const index = Math.floor(steps);
    while (found.path.length < index + 2) {
        found.last = next(system, found.last);
        found.path.push(system.project(found.last));
    }
    const [from = [0, 0], to = [0, 0]] = found.path.slice(index, index + 2);
    const part = steps - index;
    return [limit(from[0] + (to[0] - from[0]) * part), limit(from[1] + (to[1] - from[1]) * part)];
}
