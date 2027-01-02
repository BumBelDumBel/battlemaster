import type { MultiPolygon, Polygon, Position } from 'geojson';
import { isWholeWorld, PRESETS, unwrap, type Bounds } from '@/domain/geo/bounds.ts';
import type { MapShape } from '@/domain/geo/mapSettings.ts';
import { MAX_ZOOM, WORLD_SIZE } from '@/domain/geo/scale.ts';

/** What the camera has to show, and where it can go. All angles are in degrees. */

export interface Size {
    width: number;
    height: number;
    /** From the camera to the map in pixels. Only matters for the globe, as it is seen in perspective. */
    cameraDistance: number;
}

/** The poles are infinitely far away on a flat map. */
export const MAX_LATITUDE = 85;
/** Islands further away from the rest of a country are not part of its section. */
const MAX_GAP = 10;
/** Without the Canaries, Alaska or Madeira, but with Corsica and the islands of Japan. */
const MAX_MAINLAND_GAP = 3;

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

/** How far one can move. The start of the world map leaves out the Antarctic, but it can be reached. */
export function limitsOf(bounds: Bounds): Bounds {
    return isWholeWorld(bounds) ? { ...bounds, south: -MAX_LATITUDE, north: MAX_LATITUDE } : bounds;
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
    // The world repeats at the sides, so there is no end.
    const isEndless = isWholeWorld(bounds);
    const halfWidth = (size.width / scale / 2) * 360;
    const halfHeight = size.height / scale / 2;
    const y = clampOrCenter(
        mercatorY(camera.latitude),
        mercatorY(limits.north) + halfHeight,
        mercatorY(limits.south) - halfHeight,
    );
    return {
        longitude: isEndless
            ? camera.longitude
            : clampOrCenter(longitude, limits.west + halfWidth, limits.east - halfWidth),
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

/** Starts with the largest part of a country and adds everything that is not further away than `maxGap` degrees. */
function mainPart(country: Polygon | MultiPolygon, maxGap: number): { bounds: Bounds; indexes: number[] } {
    const area = ({ west, south, east, north }: Bounds) =>
        (east - west) * (north - south) * Math.cos(toRadians((north + south) / 2));
    const parts = polygonsOf(country)
        .map(([outline = []], index) => ({ index, part: boundsOf(outline) }))
        .sort((a, b) => area(b.part) - area(a.part));
    const largest = parts.shift();
    if (!largest) return { bounds: PRESETS.world, indexes: [] };
    let bounds = largest.part;
    const indexes = [largest.index];
    let hasGrown = true;
    while (hasGrown) {
        hasGrown = false;
        for (const [position, { index, part }] of parts.entries()) {
            const near = turnBounds(part, bounds);
            const gapX = Math.max(bounds.west - near.east, near.west - bounds.east);
            const gapY = Math.max(bounds.south - near.north, near.south - bounds.north);
            if (Math.max(gapX, gapY) > maxGap) continue;
            bounds = joinBounds(bounds, near);
            indexes.push(index);
            parts.splice(position, 1);
            hasGrown = true;
            break;
        }
    }
    return { bounds, indexes };
}

/** By whole circles, so that they are as close as possible to the other ones. */
function turnBounds(bounds: Bounds, other: Bounds): Bounds {
    const middle = (bounds.west + bounds.east) / 2;
    const shift = unwrap(middle, other) - middle;
    return { ...bounds, west: bounds.west + shift, east: bounds.east + shift };
}

function joinBounds(a: Bounds, b: Bounds): Bounds {
    return {
        west: Math.min(a.west, b.west),
        south: Math.min(a.south, b.south),
        east: Math.max(a.east, b.east),
        north: Math.max(a.north, b.north),
    };
}

/** The positions of all polygons that belong to the mainland, including close islands. */
export function mainlandOf(country: Polygon | MultiPolygon): number[] {
    return mainPart(country, MAX_MAINLAND_GAP).indexes;
}

/**
 * The section around one or several countries. Distant parts of each of them are left out. Otherwise, the section
 * of France would reach from the Caribbean to the Indian Ocean. Distant countries are never left out.
 */
export function sectionOfCountries(countries: readonly (Polygon | MultiPolygon)[]): Bounds {
    const [first, ...others] = countries.map((country) => mainPart(country, MAX_GAP).bounds);
    if (!first) return PRESETS.world;
    const section = others.reduce((joined, next) => joinBounds(joined, turnBounds(next, joined)), first);
    const marginX = (section.east - section.west) * 0.04;
    const marginY = (section.north - section.south) * 0.04;
    const west = section.west - marginX;
    const east = section.east + marginX;
    const isAround = east - west >= 360;
    return {
        west: isAround ? -180 : west,
        south: Math.max(section.south - marginY, -MAX_LATITUDE),
        east: isAround ? 180 : east,
        north: Math.min(section.north + marginY, MAX_LATITUDE),
    };
}

export function isInShape(longitude: number, latitude: number, shape: Polygon | MultiPolygon): boolean {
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
    return polygonsOf(shape).some(
        ([outline = [], ...holes]) => isInRing(outline) && !holes.some((hole) => isInRing(hole)),
    );
}

/** Everything outside of the section, to be drawn on top of the map. Null if there is nothing. */
export function outsideOf(bounds: Bounds, countries: Polygon | MultiPolygon | null): MultiPolygon | null {
    if (countries) {
        const polygons = polygonsOf(countries);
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
