import { describe, expect, it } from 'vitest';
import { addCorner, measureToSpot, middleOfSpot, sizeOfSpot, type SpotTarget } from './flat.ts';

const SQUARE = [
    { x: 0.2, y: 0.2 },
    { x: 0.4, y: 0.2 },
    { x: 0.4, y: 0.4 },
    { x: 0.2, y: 0.4 },
];

describe('distances on a picture', () => {
    it('are relative to the longer side', () => {
        const target: SpotTarget = { type: 'point', x: 0.5, y: 0.5 };
        // Twice as wide as high.
        expect(measureToSpot(target, { x: 0.8, y: 0.5 }, 2).distance).toBeCloseTo(0.3);
        expect(measureToSpot(target, { x: 0.5, y: 0.8 }, 2).distance).toBeCloseTo(0.15);
        expect(measureToSpot(target, { x: 0.8, y: 0.5 }, 0.5).distance).toBeCloseTo(0.15);
        expect(measureToSpot(target, { x: 0.5, y: 0.8 }, 0.5).distance).toBeCloseTo(0.3);
    });

    it('start at the edge of a circle', () => {
        const target: SpotTarget = { type: 'point', x: 0.5, y: 0.5, radius: 0.1 };
        expect(measureToSpot(target, { x: 0.5, y: 0.59 }, 1)).toEqual({
            distance: 0,
            closest: { x: 0.5, y: 0.59 },
        });
        const { distance, closest } = measureToSpot(target, { x: 0.9, y: 0.5 }, 1);
        expect(distance).toBeCloseTo(0.3);
        expect(closest.x).toBeCloseTo(0.6);
        expect(closest.y).toBeCloseTo(0.5);
    });

    it('lead to the closest of several outlines', () => {
        const other = SQUARE.map(({ x, y }) => ({ x: x + 0.5, y }));
        const target: SpotTarget = { type: 'area', outlines: [SQUARE, other] };
        expect(measureToSpot(target, { x: 0.3, y: 0.3 }, 1).distance).toBe(0);
        expect(measureToSpot(target, { x: 0.8, y: 0.25 }, 1).distance).toBe(0);
        const { distance, closest } = measureToSpot(target, { x: 0.6, y: 0.3 }, 1);
        expect(distance).toBeCloseTo(0.1);
        expect(closest.x).toBeCloseTo(0.7);
        // The edge between the last and the first corner also counts.
        expect(measureToSpot(target, { x: 0.1, y: 0.3 }, 1).distance).toBeCloseTo(0.1);
    });
});

describe('targets on a picture', () => {
    it('have a size and a middle', () => {
        expect(sizeOfSpot({ type: 'point', x: 0, y: 0 }, 1)).toBe(0);
        expect(sizeOfSpot({ type: 'point', x: 0, y: 0, radius: 0.1 }, 1)).toBeCloseTo(0.2);
        const area: SpotTarget = { type: 'area', outlines: [SQUARE] };
        expect(sizeOfSpot(area, 2)).toBeCloseTo(0.2);
        expect(middleOfSpot(area).x).toBeCloseTo(0.3);
    });

    it('get corners only where an edge is close', () => {
        const added = addCorner([SQUARE], { x: 0.3, y: 0.19 }, 1, 0.02);
        expect(added?.[0]).toEqual([SQUARE[0], { x: 0.3, y: 0.19 }, ...SQUARE.slice(1)]);
        expect(addCorner([SQUARE], { x: 0.3, y: 0.1 }, 1, 0.02)).toBeNull();
    });
});
