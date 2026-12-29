/** Calculations on a globe, for which directions are easier than angles. */

/** The mean radius of the earth in kilometers. */
export const EARTH_RADIUS = 6371.0088;

/** A direction from the center of the earth, with the length 1. */
export type Vector = readonly [number, number, number];

export function toVector(lng: number, lat: number): Vector {
    const [x, y] = [(lng * Math.PI) / 180, (lat * Math.PI) / 180];
    return [Math.cos(y) * Math.cos(x), Math.cos(y) * Math.sin(x), Math.sin(y)];
}

export function toPlace([x, y, z]: Vector): { lat: number; lng: number } {
    return {
        lat: (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI,
        lng: (Math.atan2(y, x) * 180) / Math.PI,
    };
}

export const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vector, b: Vector): Vector => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
];
export const lengthOf = (a: Vector) => Math.hypot(...a);

/** In radians. Also exact for places that are very close to each other. */
export const angleBetween = (a: Vector, b: Vector) => Math.atan2(lengthOf(cross(a, b)), dot(a, b));
