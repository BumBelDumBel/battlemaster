/** A part of the world between two meridians and two circles of latitude. All angles are in degrees. */
export interface Bounds {
    west: number;
    south: number;
    /** More than 180 if the section crosses the date line. */
    east: number;
    north: number;
}

/** They overlap, and also show parts of neighboring countries. */
export const PRESETS = {
    world: { west: -180, south: -58, east: 180, north: 84 },
    europe: { west: -25, south: 34, east: 45, north: 72 },
    africa: { west: -20, south: -36, east: 53, north: 38 },
    northAmerica: { west: -170, south: 7, east: -50, north: 75 },
    centralAmerica: { west: -118, south: 5, east: -58, north: 34 },
    southAmerica: { west: -83, south: -56, east: -33, north: 14 },
    asia: { west: 25, south: -11, east: 190, north: 78 },
    westAsia: { west: 25, south: 12, east: 61, north: 44 },
    centralAsia: { west: 46, south: 35, east: 88, north: 56 },
    southAsia: { west: 43, south: -1, east: 98, north: 40 },
    eastAsia: { west: 73, south: 18, east: 150, north: 54 },
    southeastAsia: { west: 91, south: -12, east: 142, north: 29 },
    oceania: { west: 110, south: -50, east: 215, north: 22 },
} as const satisfies Record<string, Bounds>;
export type PresetName = keyof typeof PRESETS;
export const PRESET_NAMES = Object.keys(PRESETS) as [PresetName, ...PresetName[]];

export function isWholeWorld({ west, east }: Bounds): boolean {
    return east - west >= 360;
}

/** Turns the longitude by whole circles until it is in the section, or as close as possible to it. */
export function unwrap(longitude: number, { west, east }: Bounds): number {
    const middle = (west + east) / 2;
    return longitude - 360 * Math.round((longitude - middle) / 360);
}

/** The world map starts without the poles, but they still belong to it. */
export function isInside(longitude: number, latitude: number, bounds: Bounds): boolean {
    if (isWholeWorld(bounds)) return true;
    const turned = unwrap(longitude, bounds);
    return (
        latitude >= bounds.south && latitude <= bounds.north && turned >= bounds.west && turned <= bounds.east
    );
}
