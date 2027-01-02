import type { MultiPolygon, Position } from 'geojson';
import { describe, expect, it } from 'vitest';
import { isInside, PRESETS, unwrap } from '@/domain/geo/bounds.ts';
import { MAX_ZOOM } from '@/domain/geo/scale.ts';
import {
    fitSection,
    isInShape,
    limitCamera,
    MAX_LATITUDE,
    outsideOf,
    mainlandOf,
    sectionOfCountries,
} from './sections.ts';

const size = { width: 1200, height: 700, cameraDistance: 1600 };

function box(west: number, south: number, east: number, north: number): Position[] {
    return [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
    ];
}
function country(...polygons: Position[][][]): MultiPolygon {
    return { type: 'MultiPolygon', coordinates: polygons };
}

describe('sections', () => {
    it('recognizes places on the other side of the date line', () => {
        expect(unwrap(-172, PRESETS.oceania)).toBe(188);
        expect(isInside(-172, -13, PRESETS.oceania)).toBe(true);
        expect(isInside(-120, -13, PRESETS.oceania)).toBe(false);
        expect(isInside(-172, 0, PRESETS.world)).toBe(true);
    });

    it('leaves out distant parts of a country, but keeps near islands', () => {
        const mainland = [box(-5, 42, 8, 51)];
        const section = sectionOfCountries([
            country([box(-54, 2, -51, 6)], mainland, [box(8.5, 41, 9.5, 43)]),
        ]);
        expect(section.west).toBeGreaterThan(-6);
        expect(section.east).toBeGreaterThan(9.5);
        expect(section.south).toBeLessThan(41);
    });

    it('joins a country that is cut at the date line', () => {
        const section = sectionOfCountries([country([box(30, 45, 180, 75)], [box(-180, 65, -170, 70)])]);
        expect(section.west).toBeGreaterThan(20);
        expect(section.east).toBeGreaterThan(190);
        expect(section.east).toBeLessThan(200);
    });

    it('contains all countries of a grouping, no matter how far apart they are', () => {
        const section = sectionOfCountries([
            country([box(113, -39, 153, -11)]),
            country([box(166, -47, 178, -34)], [box(-177, -44, -176, -43)]),
        ]);
        expect(section.west).toBeLessThan(113);
        expect(section.east).toBeGreaterThan(184);
        expect(section.east).toBeLessThan(190);
        // Never more than the whole world, although there is a margin.
        const around = sectionOfCountries([country([box(-178, 0, 178, 5)])]);
        expect(around).toMatchObject({ west: -180, east: 180 });
    });

    it('knows what belongs to the mainland', () => {
        const alaska = [box(-168, 54, -130, 71)];
        const mainland = [box(-125, 25, -67, 49)];
        const nearIsland = [box(-82, 24, -81, 24.5)];
        expect(mainlandOf(country(alaska, mainland, nearIsland)).sort()).toEqual([1, 2]);
    });

    it('knows that an enclosed country is outside', () => {
        const shape = country([box(16, -35, 33, -22), box(27, -31, 29, -28)]);
        expect(isInShape(20, -30, shape)).toBe(true);
        expect(isInShape(28, -30, shape)).toBe(false);
        expect(isInShape(10, -30, shape)).toBe(false);
        // The rest of the world with a hole, and the enclosed country.
        expect(outsideOf(PRESETS.world, shape)?.coordinates.map((rings) => rings.length)).toEqual([2, 1]);
    });
});

describe('camera', () => {
    it.each(['flat', 'globe'] as const)('starts at the closest allowed view (%s)', (shape) => {
        for (const bounds of Object.values(PRESETS)) {
            const start = fitSection(shape, bounds, size);
            const limited = limitCamera(shape, bounds, size, start);
            expect(limited.longitude).toBeCloseTo(start.longitude);
            expect(limited.latitude).toBeCloseTo(start.latitude);
            expect(limited.zoom).toBeCloseTo(start.zoom);
        }
    });

    it.each(['flat', 'globe'] as const)('stays in the section (%s)', (shape) => {
        const far = { longitude: 100, latitude: -40, zoom: 20 };
        const limited = limitCamera(shape, PRESETS.europe, size, far);
        expect(limited.zoom).toBe(MAX_ZOOM);
        expect(isInside(limited.longitude, limited.latitude, PRESETS.europe)).toBe(true);
    });

    it('can turn the whole globe', () => {
        const camera = { longitude: 170, latitude: 89, zoom: 4 };
        expect(limitCamera('globe', PRESETS.world, size, camera)).toEqual({
            ...camera,
            latitude: MAX_LATITUDE,
        });
    });

    it('has no end to the sides on the flat world map', () => {
        const far = { longitude: 500, latitude: 10, zoom: 3 };
        expect(limitCamera('flat', PRESETS.world, size, far).longitude).toBe(500);
        // All other sections do.
        const limited = limitCamera('flat', PRESETS.africa, size, { ...far, longitude: 170 });
        expect(limited.longitude).toBeLessThan(PRESETS.africa.east);
    });

    it('can reach the Antarctic on the flat map', () => {
        const camera = { longitude: 0, latitude: -80, zoom: 5 };
        expect(limitCamera('flat', PRESETS.world, size, camera).latitude).toBeCloseTo(-80);
    });
});
