import type { FeatureCollection, LineString, MultiLineString, MultiPolygon, Polygon } from 'geojson';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { MapLook } from '@/domain/geo/mapSettings.ts';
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

const loadShapes = once(async (): Promise<MapData> => {
    const [world, waters] = await Promise.all([
        download(worldUrl).then((response) => response.json() as Promise<World>),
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

let relief: Relief | null = null;
const loadRelief = once(async () => {
    relief = readRelief(await (await download(reliefUrl)).arrayBuffer());
});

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
