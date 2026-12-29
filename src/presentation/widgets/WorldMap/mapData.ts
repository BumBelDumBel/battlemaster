import type { FeatureCollection, MultiLineString, MultiPolygon, Polygon } from 'geojson';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldUrl from './world.topojson?url';

type Shapes<Properties> = GeometryCollection<Properties & object>;
type World = Topology<{
    countries: Shapes<{ id: string; name: string }>;
    states: Shapes<{ id: string; name: string; country: string }>;
}>;

export interface MapData {
    countries: FeatureCollection<Polygon | MultiPolygon, { id: string; name: string }>;
    /** Without coasts, as they are visible anyway. */
    countryBorders: MultiLineString;
    stateBorders: MultiLineString;
}

let loading: Promise<MapData> | null = null;

/** Built from Natural Earth by scripts/build-map-data.mjs. Only loaded once. */
export function loadMapData(): Promise<MapData> {
    loading ??= load().catch((error: unknown) => {
        loading = null;
        throw error;
    });
    return loading;
}

async function load(): Promise<MapData> {
    const response = await fetch(worldUrl);
    if (!response.ok) throw new Error(`The map data could not be loaded (${response.status})`);
    const world = (await response.json()) as World;
    const { countries, states } = world.objects;
    return {
        countries: feature(world, countries) as MapData['countries'],
        countryBorders: mesh(world, countries, (a, b) => a !== b),
        stateBorders: mesh(world, states, (a, b) => a !== b),
    };
}
