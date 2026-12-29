import { describe, expect, it } from 'vitest';
import {
    areaOfDrawn,
    boundsAround,
    circleAround,
    drawnCorners,
    hasCrossingEdges,
    insertCorner,
    simplify,
    wayBetween,
} from './shapes.ts';
import { distanceBetween, isInArea, type Corner } from './targets.ts';

const triangle: Corner[] = [
    [-64.8, 32.3],
    [-80.2, 25.8],
    [-66.1, 18.4],
];

describe('lines', () => {
    it('follow the globe', () => {
        const way = wayBetween({ lat: 50, lng: 0 }, { lat: 50, lng: 90 });
        expect(way[0]?.[1]).toBeCloseTo(50);
        expect(way.at(-1)?.[0]).toBeCloseTo(90);
        expect(Math.max(...way.map(([, lat]) => lat))).toBeGreaterThan(58);
    });

    it('do not jump at the date line', () => {
        const way = wayBetween({ lat: 0, lng: 170 }, { lat: 10, lng: -170 });
        expect(way.at(-1)?.[0]).toBeCloseTo(190);
    });
});

it('draws circles with the real distance', () => {
    const center = { lat: 60, lng: 179 };
    for (const [lng, lat] of circleAround(center, 500)) {
        expect(distanceBetween(center, { lat, lng })).toBeCloseTo(500, 5);
        expect(lng).toBeGreaterThan(165);
    }
});

describe('the section around places', () => {
    it('is as small as possible', () => {
        const corners: Corner[] = [
            [170, 5],
            [-175, -10],
            [178, 0],
        ];
        expect(boundsAround(corners)).toEqual({ west: 170, east: 185, south: -10, north: 5 });
        expect(boundsAround([[10, 20]])).toEqual({ west: 10, east: 10, south: 20, north: 20 });
    });
});

describe('simplifying', () => {
    const coast = Array.from({ length: 5001 }, (_, index): Corner => {
        const angle = (index / 5000) * 2 * Math.PI;
        const radius = 5 + 0.05 * Math.sin(angle * 700);
        return [radius * Math.cos(angle), radius * Math.sin(angle)];
    });
    const island: Corner[] = [
        [20, 0],
        [20.001, 0],
        [20.001, 0.001],
        [20, 0],
    ];

    it('keeps the shape with fewer corners, and leaves out tiny islands', () => {
        const simple = simplify([[coast], [island]], 300);
        expect(simple).toHaveLength(1);
        expect(simple.flat(2).length).toBeLessThan(500);
        expect(isInArea({ lat: 0, lng: 4.8 }, { polygons: simple })).toBe(true);
        expect(isInArea({ lat: 0, lng: 5.2 }, { polygons: simple })).toBe(false);
    });

    it('never removes everything', () => {
        expect(simplify([[island]])).toHaveLength(1);
    });
});

describe('drawn shapes', () => {
    it('can be changed after they were saved', () => {
        const polygons = areaOfDrawn(triangle);
        expect(polygons.flat(2).length).toBeGreaterThan(50);
        expect(drawnCorners({ type: 'area', polygons })).toEqual(triangle);
        expect(drawnCorners({ type: 'area', polygons, source: 'osm' })).toBeNull();
        expect(drawnCorners({ type: 'area', polygons: [...polygons, ...polygons] })).toBeNull();
    });

    it('must not cross themselves', () => {
        expect(hasCrossingEdges(triangle)).toBe(false);
        const bowTie: Corner[] = [
            [0, 0],
            [10, 10],
            [10, 0],
            [0, 10],
        ];
        expect(hasCrossingEdges(bowTie)).toBe(true);
    });

    it('get new corners at the closest edge', () => {
        const added = insertCorner(triangle, [-72, 30]);
        expect(added[1]).toEqual([-72, 30]);
        expect(added).toHaveLength(4);
    });
});
