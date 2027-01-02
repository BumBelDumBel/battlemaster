import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { COUNTRY_ALIASES } from '@/domain/geo/countryNames.ts';
import { GROUPING_NAMES, GROUPINGS } from '@/domain/geo/groupings.ts';
import { loadMapData, loadRegions, type MapData, type Region } from './mapData.ts';
import { regionAt, searchRegions } from './regions.ts';
import { isInShape } from './sections.ts';

let data: MapData;
let regions: Region[];

beforeAll(async () => {
    vi.stubGlobal('fetch', (url: string) => Promise.resolve(new Response(readFileSync(`.${url}`))));
    [data, regions] = await Promise.all([loadMapData('basic'), loadRegions()]);
    vi.unstubAllGlobals();
});

const idsOf = () => data.countries.features.map(({ properties }) => properties.id);
const at = (kind: Region['kind'], lat: number, lng: number) => regionAt(regions, kind, { lat, lng })?.name;

describe('the map data', () => {
    it('has every country only once', () => {
        expect(new Set(idsOf()).size).toBe(idsOf().length);
    });

    it.each([
        ['Simferopol', 44.95, 34.1, 'Ukraine'],
        ['Sevastopol', 44.6, 33.55, 'Ukraine'],
        ['Krasnodar', 45.04, 38.98, 'Russia'],
        ['Baikonur', 45.96, 63.31, 'Kazakhstan'],
        ['Akrotiri', 34.6, 32.97, 'Cyprus'],
        ['Guantanamo Bay', 19.93, -75.12, 'Cuba'],
        ['Hargeisa', 9.56, 44.06, 'Somaliland'],
        ['Pristina', 42.66, 21.16, 'Kosovo'],
    ])('shows %s in the expected country', (_, lat, lng, country) => {
        expect(at('country', lat, lng)).toBe(country);
    });

    it.each([
        ['Tarawa', 1.36, 173.15, 'Kiribati'],
        ['Kiritimati', 1.85, -157.4, 'Kiribati'],
    ])('has tiny islands like %s', (_, lat, lng, country) => {
        const islands = regions.find(({ kind, name }) => kind === 'country' && name === country)?.shape;
        const outlines = islands?.type === 'MultiPolygon' ? islands.coordinates : [];
        const isNear = ([x = 0, y = 0]: number[]) => Math.hypot(x - lng, y - lat) < 0.5;
        expect(outlines.some(([outline = []]) => outline.some(isNear))).toBe(true);
    });

    it('has Baikonur as a part of the state around it', () => {
        expect(at('state', 45.96, 63.31)).toBe('Kyzylorda');
    });

    it('has all countries of the groupings, and those with other names', () => {
        const ids = idsOf();
        const codes = [...Object.keys(COUNTRY_ALIASES), ...GROUPING_NAMES.flatMap((name) => GROUPINGS[name])];
        expect(codes.filter((code) => !ids.includes(code))).toEqual([]);
    });
});

describe('searching countries', () => {
    it.each([
        ['UK', 'United Kingdom', 'UK'],
        ['usa', 'United States of America', 'USA'],
        ['de', 'Germany', 'DE'],
        ['UAE', 'United Arab Emirates', 'UAE'],
        ['cote d’ivoire', 'Ivory Coast', "Côte d'Ivoire"],
        ['turkiye', 'Turkey', 'Türkiye'],
        ['czechia', 'Czech Republic', 'Czechia'],
        ['gambia', 'Gambia', null],
        ['china', 'China', null],
    ])('finds "%s"', (text, name, alias) => {
        expect(searchRegions(regions, text, 1)[0]).toMatchObject({ region: { name }, alias });
    });
});

describe('joined countries', () => {
    it('are one shape without the borders between them', () => {
        const benelux = data.joinCountries(GROUPINGS.benelux, false);
        const luxembourgCity = [6.13, 49.61] as const;
        expect(benelux && isInShape(...luxembourgCity, benelux.shape)).toBe(true);
        expect(benelux && isInShape(2.35, 48.86, benelux.shape)).toBe(false);
        expect(benelux?.section.east).toBeLessThan(8);
    });

    it('can be limited to the mainland', () => {
        const all = data.joinCountries(['USA'], false);
        const mainland = data.joinCountries(['USA'], true);
        const anchorage = [-149.5, 61.3] as const;
        expect(all && isInShape(...anchorage, all.shape)).toBe(true);
        expect(mainland && isInShape(...anchorage, mainland.shape)).toBe(false);
        expect(mainland && isInShape(-105, 39.7, mainland.shape)).toBe(true);
        expect(mainland?.section.west).toBeGreaterThan(-130);
    });

    it('do not need to exist', () => {
        expect(data.joinCountries(['???'], false)).toBeNull();
        expect(data.joinCountries(['???', 'BEL'], false)).not.toBeNull();
    });
});
