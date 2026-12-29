import type { MultiPolygon, Position } from 'geojson';
import { describe, expect, it } from 'vitest';
import { isInside, PRESETS, unwrap } from '@/domain/geo/bounds.ts';
import {
    fitSection,
    isInCountry,
    limitCamera,
    MAX_LATITUDE,
    MAX_ZOOM,
    outsideOf,
    sectionOfCountry,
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
        const section = sectionOfCountry(country([box(-54, 2, -51, 6)], mainland, [box(8.5, 41, 9.5, 43)]));
        expect(section.west).toBeGreaterThan(-6);
        expect(section.east).toBeGreaterThan(9.5);
        expect(section.south).toBeLessThan(41);
    });

    it('joins a country that is cut at the date line', () => {
        const section = sectionOfCountry(country([box(30, 45, 180, 75)], [box(-180, 65, -170, 70)]));
        expect(section.west).toBeGreaterThan(20);
        expect(section.east).toBeGreaterThan(190);
        expect(section.east).toBeLessThan(200);
    });

    it('knows that an enclosed country is outside', () => {
        const shape = country([box(16, -35, 33, -22), box(27, -31, 29, -28)]);
        expect(isInCountry(20, -30, shape)).toBe(true);
        expect(isInCountry(28, -30, shape)).toBe(false);
        expect(isInCountry(10, -30, shape)).toBe(false);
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

    it('can reach the Antarctic on the flat map', () => {
        const camera = { longitude: 0, latitude: -80, zoom: 5 };
        expect(limitCamera('flat', PRESETS.world, size, camera).latitude).toBeCloseTo(-80);
    });
});
