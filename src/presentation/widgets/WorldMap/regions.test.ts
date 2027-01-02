import { describe, expect, it } from 'vitest';
import { isInArea } from '@/domain/geo/targets.ts';
import type { Region } from './mapData.ts';
import { middleOf, regionAt, searchRegions, toggleRegion } from './regions.ts';

function square(kind: Region['kind'], name: string, west: number): Region {
    const ring = [
        [west, 0],
        [west + 1, 0],
        [west + 1, 1],
        [west, 1],
        [west, 0],
    ];
    return { kind, name, detail: '', shape: { type: 'Polygon', coordinates: [ring] } };
}
const belgium = square('country', 'Belgium', 0);
const netherlands = square('country', 'Netherlands', 1);
const flanders = square('state', 'Flanders', 0);
const regions = [flanders, belgium, netherlands, square('natural', 'Île de la Cité', 5)];

it('finds the region of a place', () => {
    expect(regionAt(regions, 'country', { lat: 0.5, lng: 0.5 })).toBe(belgium);
    expect(regionAt(regions, 'state', { lat: 0.5, lng: 0.5 })).toBe(flanders);
    expect(regionAt(regions, 'country', { lat: 0.5, lng: 5.5 })).toBeNull();
});

it('searches without accents, and for every word', () => {
    const names = (text: string) => searchRegions(regions, text, 5).map(({ region }) => region.name);
    expect(names('ile')).toEqual(['Île de la Cité']);
    expect(names('cite')).toEqual(['Île de la Cité']);
    expect(names('NETHER')).toEqual(['Netherlands']);
    expect(names('b')).toEqual([]);
    expect(names('lands')).toEqual([]);
});

describe('several regions as one area', () => {
    it('are added and removed with their names', () => {
        const one = toggleRegion(null, belgium, regions);
        const both = toggleRegion(one, netherlands, regions);
        expect(both).toMatchObject({ name: 'Belgium, Netherlands' });
        expect(both && isInArea({ lat: 0.5, lng: 1.5 }, both)).toBe(true);
        expect(toggleRegion(both, belgium, regions)).toEqual(toggleRegion(null, netherlands, regions));
        expect(toggleRegion(one, belgium, regions)).toBeNull();
    });

    it('keep a name that was typed in', () => {
        const one = toggleRegion(null, belgium, regions);
        const named = one && { ...one, name: 'Benelux' };
        expect(toggleRegion(named, netherlands, regions)).toMatchObject({ name: 'Benelux' });
    });

    it('replace a point', () => {
        const point = { type: 'point', lat: 1, lng: 1, name: 'Petra' } as const;
        expect(toggleRegion(point, belgium, regions)).toMatchObject({ type: 'area', name: 'Belgium' });
    });
});

it('finds a place in the middle of the largest part', () => {
    const [ring = []] = square('natural', '', 5).shape.coordinates as [number, number][][];
    expect(middleOf([[ring]])).toEqual({ lat: 0.5, lng: 5.5 });
});
