import { describe, expect, it } from 'vitest';
import {
    distanceBetween,
    isInArea,
    largestPartOf,
    measureTo,
    targetSchema,
    withShortEdges,
    type AreaTarget,
    type Corner,
    type Place,
} from './targets.ts';

const berlin: Place = { lat: 52.52, lng: 13.405 };
const paris: Place = { lat: 48.8566, lng: 2.3522 };

function box(west: number, south: number, east: number, north: number): Corner[] {
    return withShortEdges([
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
    ]);
}
const area = (...polygons: Corner[][][]): AreaTarget => ({ type: 'area', polygons });
const colorado = area([box(-109.05, 37, -102.05, 41)]);

describe('distances', () => {
    it('are those on the globe', () => {
        expect(distanceBetween(berlin, paris)).toBeCloseTo(877.5, 0);
        expect(distanceBetween({ lat: 0, lng: 0 }, { lat: 0, lng: 180 })).toBeCloseTo(20015, 0);
        expect(distanceBetween(berlin, berlin)).toBe(0);
    });

    it('go over the date line and the poles', () => {
        expect(distanceBetween({ lat: 0, lng: 179 }, { lat: 0, lng: -179 })).toBeCloseTo(222.4, 1);
        expect(distanceBetween({ lat: 89, lng: 0 }, { lat: 89, lng: 180 })).toBeCloseTo(222.4, 1);
    });

    it('are shorter in the north than they look on the flat map', () => {
        const equator = distanceBetween({ lat: 0, lng: 0 }, { lat: 0, lng: 10 });
        const north = distanceBetween({ lat: 60, lng: 0 }, { lat: 60, lng: 10 });
        expect(north / equator).toBeCloseTo(0.5, 2);
    });
});

describe('a point as target', () => {
    it('is never exactly hit without a radius', () => {
        const { distance, closest } = measureTo({ type: 'point', ...paris }, berlin);
        expect(distance).toBeCloseTo(877.5, 0);
        expect(closest).toEqual(paris);
    });

    it('is hit inside of the radius, and measured from its edge outside', () => {
        const target = { type: 'point', ...paris, radius: 100 } as const;
        expect(measureTo(target, { lat: 49, lng: 2 })).toEqual({ distance: 0, closest: { lat: 49, lng: 2 } });
        const { distance, closest } = measureTo(target, berlin);
        expect(distance).toBeCloseTo(777.5, 0);
        expect(distanceBetween(paris, closest)).toBeCloseTo(100);
        expect(distanceBetween(berlin, closest)).toBeCloseTo(distance);
    });
});

describe('an area as target', () => {
    it('is hit anywhere inside', () => {
        const denver = { lat: 39.74, lng: -104.99 };
        expect(measureTo(colorado, denver)).toEqual({ distance: 0, closest: denver });
    });

    it('is measured to the closest point of the border, which can be on an edge', () => {
        const { distance, closest } = measureTo(colorado, { lat: 45, lng: -105.3 });
        expect(distance).toBeCloseTo(444.8, 0);
        expect(closest.lat).toBeCloseTo(41, 1);
        expect(closest.lng).toBeCloseTo(-105.3, 1);
        // And at a corner.
        expect(measureTo(colorado, { lat: 30, lng: -115 }).closest.lat).toBeCloseTo(37);
    });

    it('can have holes and several parts', () => {
        const shape = area([box(0, 0, 10, 10), box(4, 4, 6, 6)], [box(20, 0, 21, 1)]);
        expect(isInArea({ lat: 2, lng: 2 }, shape)).toBe(true);
        expect(isInArea({ lat: 5, lng: 5 }, shape)).toBe(false);
        expect(isInArea({ lat: 0.5, lng: 20.5 }, shape)).toBe(true);
        expect(measureTo(shape, { lat: 5, lng: 5 }).distance).toBeCloseTo(110.8, 0);
    });

    it('can cross the date line, as one part or cut into two', () => {
        for (const shape of [
            area([box(177, -19, 182, -12)]),
            area([box(177, -19, 180, -12)], [box(-180, -19, -178, -12)]),
        ]) {
            expect(isInArea({ lat: -15, lng: 178 }, shape)).toBe(true);
            expect(isInArea({ lat: -15, lng: -179 }, shape)).toBe(true);
            expect(isInArea({ lat: -15, lng: -170 }, shape)).toBe(false);
            expect(measureTo(shape, { lat: -15, lng: -177 }).distance).toBeCloseTo(107.4, 0);
        }
    });

    it('follows circles of latitude because of additional corners', () => {
        const place = { lat: 41.02, lng: -105.55 };
        const long: Corner[] = [
            [-109.05, 37],
            [-102.05, 37],
            [-102.05, 41],
            [-109.05, 41],
            [-109.05, 37],
        ];
        // The shortest way between the corners is further in the north, and would even be behind the place.
        expect(measureTo(colorado, place).distance).toBeCloseTo(2.2, 1);
        expect(Math.abs(measureTo(area([long]), place).distance - 2.2)).toBeGreaterThan(1);
    });
});

describe('sizes', () => {
    it('are the longer side', () => {
        expect(largestPartOf({ type: 'point', ...paris }).size).toBe(0);
        expect(largestPartOf({ type: 'point', ...paris, radius: 50 }).size).toBe(100);
        expect(largestPartOf(colorado).size).toBeCloseTo(604, -1);
    });

    it('do not depend on how far the parts are apart', () => {
        const islands = area([box(0, 0, 0.1, 0.1)], [box(50, 0, 50.2, 0.1)]);
        expect(largestPartOf(islands).size).toBeCloseTo(22.2, 0);
    });
});

describe('the format', () => {
    it('refuses impossible places and outlines', () => {
        expect(targetSchema.safeParse({ type: 'point', lat: 91, lng: 0 }).success).toBe(false);
        expect(targetSchema.safeParse({ type: 'point', ...paris, radius: 0 }).success).toBe(false);
        expect(targetSchema.safeParse(area([[[0, 0]]])).success).toBe(false);
        expect(targetSchema.safeParse(area()).success).toBe(false);
        expect(targetSchema.safeParse(colorado).success).toBe(true);
    });
});
