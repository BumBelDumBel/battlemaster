import { describe, expect, it } from 'vitest';
import { kilometersPerPixelAt } from '@/domain/geo/scale.ts';
import type { Corner, Target } from '@/domain/geo/targets.ts';
import { dotsFor, partsOf } from './dots.ts';

/** With the size in degrees. */
function square(lng: number, lat: number, size: number): Corner[][] {
    const [west, south, east, north] = [lng - size / 2, lat - size / 2, lng + size / 2, lat + size / 2];
    return [
        [
            [west, south],
            [east, south],
            [east, north],
            [west, north],
            [west, south],
        ],
    ];
}
const dotsAt = (zoom: number, ...polygons: Corner[][][]) =>
    dotsFor(partsOf({ type: 'area', polygons }), (latitude) => kilometersPerPixelAt(zoom, latitude)).map(
        ([lng, lat]) => [Math.round(lng), Math.round(lat)],
    );

describe('dots', () => {
    it('mark an area until it is large enough', () => {
        // 1 degree is about 1.4 pixels at zoom 0, and 23 at zoom 4.
        expect(dotsAt(0, square(10, 0, 1))).toEqual([[10, 0]]);
        expect(dotsAt(4, square(10, 0, 1))).toEqual([]);
    });

    it('are shared by parts that are close together', () => {
        const islands = [square(10, 0, 0.2), square(12, 1, 0.3), square(60, 0, 0.1)];
        expect(dotsAt(1, ...islands)).toEqual([
            [12, 1],
            [60, 0],
        ]);
        expect(dotsAt(4, ...islands)).toHaveLength(3);
    });

    it('are not needed next to something visible', () => {
        const mainland = square(0, 0, 20);
        expect(dotsAt(1, mainland, square(12, 10, 0.2))).toEqual([]);
        expect(dotsAt(1, mainland, square(50, 0, 0.2))).toEqual([[50, 0]]);
    });

    it('are shared across the date line', () => {
        expect(dotsAt(0, square(179, 0, 0.3), square(-179, 0, 0.2))).toEqual([[179, 0]]);
    });

    it('are not needed for points and circles', () => {
        const circle: Target = { type: 'point', lat: 0, lng: 0, radius: 1 };
        expect(partsOf(circle)).toEqual([]);
        expect(partsOf(null)).toEqual([]);
    });
});
