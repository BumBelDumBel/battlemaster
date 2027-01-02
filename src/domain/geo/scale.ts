import { EARTH_RADIUS } from './vectors.ts';

/** How large something is on the screen. The zoom is the one of the map library. */

/** Width of the whole world in pixels at zoom 0. */
export const WORLD_SIZE = 512;
/** More would only look precise, as the data does not support it. */
export const MAX_ZOOM = 7;

/** On the flat map, everything gets larger towards the poles. */
export function kilometersPerPixelAt(zoom: number, latitude: number): number {
    const circle = 2 * Math.PI * EARTH_RADIUS * Math.cos((latitude * Math.PI) / 180);
    return circle / (WORLD_SIZE * 2 ** zoom);
}
