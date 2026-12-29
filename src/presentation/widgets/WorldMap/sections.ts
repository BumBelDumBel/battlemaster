import type { MultiPolygon, Polygon, Position } from 'geojson';

/** Which part of the world a map shows. All angles are in degrees. */

export interface Bounds {
    west: number;
    south: number;
    /** More than 180 if the section crosses the date line. */
    east: number;
    north: number;
}

export interface Size {
    width: number;
    height: number;
    /** From the camera to the map in pixels. Only matters for the globe, as it is seen in perspective. */
    cameraDistance: number;
}

export type MapShape = 'flat' | 'globe';

export const PRESETS = {
    world: { west: -180, south: -58, east: 180, north: 84 },
    europe: { west: -25, south: 34, east: 45, north: 72 },
    germany: { west: 5, south: 47, east: 16, north: 55.5 },
    asia: { west: 25, south: -11, east: 190, north: 78 },
    africa: { west: -20, south: -36, east: 53, north: 38 },
    northAmerica: { west: -170, south: 7, east: -50, north: 75 },
    southAmerica: { west: -83, south: -56, east: -33, north: 14 },
    oceania: { west: 110, south: -50, east: 215, north: 22 },
} as const satisfies Record<string, Bounds>;
export type PresetName = keyof typeof PRESETS;

/** The poles are infinitely far away on a flat map. */
export const MAX_LATITUDE = 85;
/** More would only look precise, as the data does not support it. */
export const MAX_ZOOM = 7;
/** Width of the whole world in pixels at zoom 0. */
const WORLD_SIZE = 512;
/** Islands further away from the rest of a country are not part of its section. */
const MAX_GAP = 10;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Between two limits, or in the middle if they are closer together than what has to fit in between. */
function clampOrCenter(value: number, min: number, max: number): number {
    return min > max ? (min + max) / 2 : clamp(value, min, max);
}

/** Position on the flat map from 0 (north) to 1 (south). */
function mercatorY(latitude: number): number {
    return (1 - Math.asinh(Math.tan(toRadians(latitude))) / Math.PI) / 2;
}
function latitudeOf(y: number): number {
    return (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
}

export function isWholeWorld({ west, east }: Bounds): boolean {
    return east - west >= 360;
}

/** How far one can move. The start of the world map leaves out the Antarctic, but it can be reached. */
export function limitsOf(bounds: Bounds): Bounds {
    return isWholeWorld(bounds) ? { ...bounds, south: -MAX_LATITUDE, north: MAX_LATITUDE } : bounds;
}

/** Turns the longitude by whole circles until it is in the section, or as close as possible to it. */
export function unwrap(longitude: number, { west, east }: Bounds): number {
    const middle = (west + east) / 2;
    return longitude - 360 * Math.round((longitude - middle) / 360);
}

export function isInside(longitude: number, latitude: number, bounds: Bounds): boolean {
    if (latitude < bounds.south || latitude > bounds.north) return false;
    return (
        isWholeWorld(bounds) ||
        Math.abs(unwrap(longitude, bounds) - (bounds.west + bounds.east) / 2) <=
            (bounds.east - bounds.west) / 2
    );
}

export interface Camera {
    longitude: number;
    latitude: number;
    zoom: number;
}

/** How far the section reaches from the center of a globe with the given radius, in pixels. */
function extentOnGlobe(bounds: Bounds, latitude: number, radius: number, distance: number): [number, number] {
    const middle = toRadians(latitude);
    const steps = 24;
    let x = 0;
    let y = 0;
    for (let i = 0; i <= steps; i++) {
        for (let j = 0; j <= steps; j++) {
            const angle = toRadians((bounds.east - bounds.west) * (i / steps - 0.5));
            const point = toRadians(bounds.south + ((bounds.north - bounds.south) * j) / steps);
            const depth =
                Math.sin(middle) * Math.sin(point) + Math.cos(middle) * Math.cos(point) * Math.cos(angle);
            // On the other side of the globe, so the whole globe has to fit.
            if (depth <= 0) {
                const edge = (radius * distance) / Math.sqrt(distance ** 2 + 2 * distance * radius);
                return [edge, edge];
            }
            // What is further away from the camera looks smaller.
            const scale = (radius * distance) / (distance + radius * (1 - depth));
            const up =
                Math.cos(middle) * Math.sin(point) - Math.sin(middle) * Math.cos(point) * Math.cos(angle);
            x = Math.max(x, scale * Math.abs(Math.cos(point) * Math.sin(angle)));
            y = Math.max(y, scale * Math.abs(up));
        }
    }
    return [x, y];
}

/** The largest globe on which the section fits into the given area. */
function fitGlobe(bounds: Bounds, latitude: number, { width, height, cameraDistance }: Size): number {
    let min = 1;
    let max = WORLD_SIZE * 2 ** MAX_ZOOM;
    for (let i = 0; i < 40; i++) {
        const radius = (min + max) / 2;
        const [x, y] = extentOnGlobe(bounds, latitude, radius, cameraDistance);
        if (x <= width / 2 && y <= height / 2) min = radius;
        else max = radius;
    }
    return min;
}

/** The library zooms further in towards the poles, so that the flat map and the globe have the same scale. */
const globeCorrection = (latitude: number) => Math.log2(Math.cos(toRadians(latitude)));

/** Shows the whole section in the middle of the given area. */
export function fitSection(shape: MapShape, bounds: Bounds, size: Size): Camera {
    const longitude = (bounds.west + bounds.east) / 2;
    if (shape === 'globe') {
        const latitude = isWholeWorld(bounds) ? 20 : (bounds.south + bounds.north) / 2;
        const radius = fitGlobe(bounds, latitude, size);
        const zoom = Math.log2((radius * 2 * Math.PI) / WORLD_SIZE) + globeCorrection(latitude);
        return { longitude, latitude, zoom: Math.min(zoom, MAX_ZOOM) };
    }
    const top = mercatorY(bounds.north);
    const bottom = mercatorY(bounds.south);
    const scale = Math.min(size.width / ((bounds.east - bounds.west) / 360), size.height / (bottom - top));
    const zoom = Math.min(Math.log2(scale / WORLD_SIZE), MAX_ZOOM);
    return { longitude, latitude: latitudeOf((top + bottom) / 2), zoom };
}

/** The closest allowed view. On the flat map, the given area only shows the section, as soon as this is possible. */
export function limitCamera(shape: MapShape, bounds: Bounds, size: Size, camera: Camera): Camera {
    const start = fitSection(shape, bounds, size);
    const limits = limitsOf(bounds);
    const longitude = unwrap(camera.longitude, bounds);
    if (shape === 'globe') {
        const latitude = clamp(camera.latitude, limits.south, limits.north);
        const minZoom = start.zoom - globeCorrection(start.latitude) + globeCorrection(latitude);
        return {
            longitude: isWholeWorld(bounds) ? longitude : clamp(longitude, limits.west, limits.east),
            latitude,
            zoom: clamp(camera.zoom, minZoom, MAX_ZOOM),
        };
    }
    const zoom = clamp(camera.zoom, start.zoom, MAX_ZOOM);
    const scale = WORLD_SIZE * 2 ** zoom;
    const halfWidth = (size.width / scale / 2) * 360;
    const halfHeight = size.height / scale / 2;
    const y = clampOrCenter(
        mercatorY(camera.latitude),
        mercatorY(limits.north) + halfHeight,
        mercatorY(limits.south) - halfHeight,
    );
    return {
        longitude: clampOrCenter(longitude, limits.west + halfWidth, limits.east - halfWidth),
        latitude: latitudeOf(y),
        zoom,
    };
}

// ---- Countries ----

function polygonsOf(shape: Polygon | MultiPolygon): Position[][][] {
    return shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
}

function boundsOf(ring: readonly Position[]): Bounds {
    const longitudes = ring.map(([x = 0]) => x);
    const latitudes = ring.map(([, y = 0]) => y);
    return {
        west: Math.min(...longitudes),
        south: Math.min(...latitudes),
        east: Math.max(...longitudes),
        north: Math.max(...latitudes),
    };
}

/**
 * The section around a country. Starts with its largest part and adds everything that is not far away.
 * Otherwise, the section of France would reach from the Caribbean to the Indian Ocean.
 */
export function sectionOfCountry(country: Polygon | MultiPolygon): Bounds {
    const area = ({ west, south, east, north }: Bounds) =>
        (east - west) * (north - south) * Math.cos(toRadians((north + south) / 2));
    const parts = polygonsOf(country)
        .map(([outline = []]) => boundsOf(outline))
        .sort((a, b) => area(b) - area(a));
    let section = parts.shift() ?? PRESETS.world;
    let hasGrown = true;
    while (hasGrown) {
        hasGrown = false;
        for (const [index, part] of parts.entries()) {
            const shift = unwrap((part.west + part.east) / 2, section) - (part.west + part.east) / 2;
            const west = part.west + shift;
            const east = part.east + shift;
            const gapX = Math.max(section.west - east, west - section.east);
            const gapY = Math.max(section.south - part.north, part.south - section.north);
            if (Math.max(gapX, gapY) > MAX_GAP) continue;
            section = {
                west: Math.min(section.west, west),
                south: Math.min(section.south, part.south),
                east: Math.max(section.east, east),
                north: Math.max(section.north, part.north),
            };
            parts.splice(index, 1);
            hasGrown = true;
            break;
        }
    }
    const marginX = (section.east - section.west) * 0.04;
    const marginY = (section.north - section.south) * 0.04;
    return {
        west: section.west - marginX,
        south: Math.max(section.south - marginY, -MAX_LATITUDE),
        east: section.east + marginX,
        north: Math.min(section.north + marginY, MAX_LATITUDE),
    };
}

export function isInCountry(longitude: number, latitude: number, country: Polygon | MultiPolygon): boolean {
    const isInRing = (ring: readonly Position[]) => {
        let isIn = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [x1 = 0, y1 = 0] = ring[i] ?? [];
            const [x2 = 0, y2 = 0] = ring[j] ?? [];
            if (
                y1 > latitude !== y2 > latitude &&
                longitude < ((x2 - x1) * (latitude - y1)) / (y2 - y1) + x1
            ) {
                isIn = !isIn;
            }
        }
        return isIn;
    };
    return polygonsOf(country).some(
        ([outline = [], ...holes]) => isInRing(outline) && !holes.some((hole) => isInRing(hole)),
    );
}

/** Everything outside of the section, to be drawn on top of the map. Null if there is nothing. */
export function outsideOf(bounds: Bounds, country: Polygon | MultiPolygon | null): MultiPolygon | null {
    if (country) {
        const polygons = polygonsOf(country);
        const world = rectangle({ west: -180, south: -90, east: 180, north: 90 });
        return {
            type: 'MultiPolygon',
            coordinates: [
                [world, ...polygons.map(([outline = []]) => outline)],
                // Other countries that are completely surrounded, e.g. Lesotho.
                ...polygons.flatMap(([, ...holes]) => holes.map((hole) => [hole])),
            ],
        };
    }
    if (isWholeWorld(bounds)) return null;
    const middle = (bounds.west + bounds.east) / 2;
    const world = rectangle({ west: middle - 180, south: -90, east: middle + 180, north: 90 });
    return { type: 'MultiPolygon', coordinates: [[world, rectangle(bounds)]] };
}

function rectangle({ west, south, east, north }: Bounds): Position[] {
    return [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
    ];
}
