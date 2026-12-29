import type { FeatureCollection, LineString, MultiLineString, MultiPolygon, Polygon } from 'geojson';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { MapLook } from '@/domain/geo/mapSettings.ts';
import regionsUrl from './regions.topojson?url';
import reliefUrl from './relief.tiles?url';
import watersUrl from './waters.topojson?url';
import worldUrl from './world.topojson?url';

/** Built from Natural Earth by scripts/build-map-data.mjs and scripts/build-map-relief.mjs. */

type Shapes<Properties> = GeometryCollection<Properties & object>;
type World = Topology<{
    countries: Shapes<{ id: string; name: string }>;
    states: Shapes<{ id: string; name: string; country: string }>;
}>;
/** The largest ones have the lowest rank. */
interface Ranked {
    rank: number;
}
type NaturalRegions = Topology<{ regions: Shapes<{ name: string | null; kind: string }> }>;
type Waters = Topology<{ lakes: Shapes<Ranked>; rivers: Shapes<Ranked> }>;

export interface MapData {
    countries: FeatureCollection<Polygon | MultiPolygon, { id: string; name: string }>;
    /** Without coasts, as they are visible anyway. */
    countryBorders: MultiLineString;
    stateBorders: MultiLineString;
    lakes: FeatureCollection<Polygon | MultiPolygon, Ranked>;
    rivers: FeatureCollection<LineString | MultiLineString, Ranked>;
}

async function download(url: string): Promise<Response> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`The map data could not be loaded (${response.status})`);
    return response;
}

/** Only loads something once, unless it fails. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
    let loading: Promise<T> | null = null;
    return () => {
        loading ??= load().catch((error: unknown) => {
            loading = null;
            throw error;
        });
        return loading;
    };
}

const loadWorld = once(async () => (await (await download(worldUrl)).json()) as World);

const loadShapes = once(async (): Promise<MapData> => {
    const [world, waters] = await Promise.all([
        loadWorld(),
        download(watersUrl).then((response) => response.json() as Promise<Waters>),
    ]);
    const { countries, states } = world.objects;
    const { lakes, rivers } = waters.objects;
    return {
        countries: feature(world, countries) as MapData['countries'],
        countryBorders: mesh(world, countries, (a, b) => a !== b),
        stateBorders: mesh(world, states, (a, b) => a !== b),
        lakes: feature(waters, lakes) as MapData['lakes'],
        rivers: feature(waters, rivers) as MapData['rivers'],
    };
});

/** Something with an outline that can be found in the Creator. */
export interface Region {
    kind: 'country' | 'state' | 'natural';
    name: string;
    /** The country of a state, or what a natural region is, e.g. `Island`. */
    detail: string;
    /** Only for countries, as in the settings of a map. */
    code?: string;
    shape: Polygon | MultiPolygon;
}

/** Only for the Creator. */
export const loadRegions = once(async (): Promise<Region[]> => {
    const [world, natural] = await Promise.all([
        loadWorld(),
        download(regionsUrl).then((response) => response.json() as Promise<NaturalRegions>),
    ]);
    const countries = feature(world, world.objects.countries).features;
    const countryNames = new Map(countries.map(({ properties }) => [properties.id, properties.name]));
    const states = feature(world, world.objects.states).features;
    return [
        ...countries.map(({ properties, geometry }) => ({
            kind: 'country' as const,
            code: properties.id,
            name: properties.name,
            detail: '',
            shape: geometry as Region['shape'],
        })),
        ...states.map(({ properties, geometry }) => ({
            kind: 'state' as const,
            name: properties.name,
            detail: countryNames.get(properties.country) ?? '',
            shape: geometry as Region['shape'],
        })),
        ...feature(natural, natural.objects.regions).features.map(({ properties, geometry }) => ({
            kind: 'natural' as const,
            name: properties.name ?? '',
            detail: properties.kind,
            shape: geometry as Region['shape'],
        })),
    ].filter(({ name, shape }) => name && (shape as Region['shape'] | null));
});

let relief: Relief | null = null;
const loadRelief = once(async () => {
    relief = readRelief(await (await download(reliefUrl)).arrayBuffer());
});

/** Maps are drawn by the graphics card. Without this, there are no maps at all. */
export function canShowMaps(): boolean {
    return document.createElement('canvas').getContext('webgl2') !== null;
}

/** Loads everything that a map needs, so that nothing has to be requested later on. */
export async function loadMapData(look: MapLook): Promise<MapData> {
    const [shapes] = await Promise.all([loadShapes(), look === 'physical' ? loadRelief() : null]);
    return shapes;
}

// ---- Relief ----

export const RELIEF_TILE_SIZE = 512;
export const RELIEF_MAX_ZOOM = 5;

type Relief = (zoom: number, column: number, row: number) => ArrayBuffer;

/** How many tiles there are before the given zoom. */
const tilesBefore = (zoom: number) => (4 ** zoom - 1) / 3;

/** See scripts/build-map-relief.mjs for the structure of the file. */
function readRelief(file: ArrayBuffer): Relief {
    const count = tilesBefore(RELIEF_MAX_ZOOM + 1);
    const view = new DataView(file);
    const starts = [count * 4];
    for (let index = 0; index < count; index++) {
        starts.push((starts[index] ?? 0) + view.getUint32(index * 4, true));
    }
    if (starts.at(-1) !== file.byteLength) throw new Error('The relief is damaged');
    return (zoom, column, row) => {
        const index = tilesBefore(zoom) + row * 2 ** zoom + column;
        return file.slice(starts[index], starts[index + 1]);
    };
}

/** A tile of the relief, which has to be loaded already. The address ends with zoom, column and row. */
export function reliefTile(url: string): ArrayBuffer {
    const [zoom = 0, column = 0, row = 0] = url.split('/').slice(-3).map(Number);
    if (!relief) throw new Error('The relief has not been loaded');
    return relief(zoom, column, row);
}
