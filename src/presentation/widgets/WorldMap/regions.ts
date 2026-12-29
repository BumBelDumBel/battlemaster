import { simplify } from '@/domain/geo/shapes.ts';
import { isInArea, type AreaTarget, type Corner, type Place, type Target } from '@/domain/geo/targets.ts';
import type { Region } from './mapData.ts';

/** Finding countries, states and natural regions, either by name or on the map. */

const cornersOf = ({ shape }: Region): Corner[][][] =>
    (shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates) as Corner[][][];

interface Box {
    west: number;
    south: number;
    east: number;
    north: number;
}
const boxes = new WeakMap<Region, Box>();

/** Remembered, as every movement of the mouse needs all of them. */
function boxOf(region: Region): Box {
    const known = boxes.get(region);
    if (known) return known;
    const box = { west: Infinity, south: Infinity, east: -Infinity, north: -Infinity };
    for (const [lng, lat] of cornersOf(region).flatMap(([outline = []]) => outline)) {
        box.west = Math.min(box.west, lng);
        box.east = Math.max(box.east, lng);
        box.south = Math.min(box.south, lat);
        box.north = Math.max(box.north, lat);
    }
    boxes.set(region, box);
    return box;
}

export function regionAt(
    regions: readonly Region[],
    kind: Region['kind'],
    { lat, lng }: Place,
): Region | null {
    const found = regions.find((region) => {
        if (region.kind !== kind) return false;
        const { west, south, east, north } = boxOf(region);
        if (lng < west || lng > east || lat < south || lat > north) return false;
        return isInArea({ lat, lng }, { polygons: cornersOf(region) });
    });
    return found ?? null;
}

/** The outline for a battle file. Always the same for the same region. */
export function areaOf(region: Region): AreaTarget['polygons'] {
    const known = areas.get(region);
    if (known) return known;
    const area = simplify(cornersOf(region));
    areas.set(region, area);
    return area;
}
const areas = new WeakMap<Region, AreaTarget['polygons']>();

/** Adds a region to an area, or removes it if it is already part of it. Null if nothing is left. */
export function toggleRegion(
    target: Target | null,
    region: Region,
    regions: readonly Region[],
): AreaTarget | null {
    const own = areaOf(region);
    // Anything that does not consist of regions is replaced.
    const old = target?.type === 'area' && !target.source ? target : null;
    if (!old) return { type: 'area', polygons: own, name: region.name };
    const keys = new Set(own.map((polygon) => JSON.stringify(polygon)));
    const others = old.polygons.filter((polygon) => !keys.has(JSON.stringify(polygon)));
    const isAdded = others.length === old.polygons.length;
    if (!isAdded && others.length === 0) return null;
    // A name that was typed in stays as it is.
    const names = old.name?.split(', ') ?? [];
    const known = new Set(regions.map(({ name }) => name));
    const newNames = isAdded ? [...names, region.name] : names.filter((name) => name !== region.name);
    const name = names.every((part) => known.has(part)) ? newNames.join(', ') : old.name;
    return {
        type: 'area',
        polygons: isAdded ? [...others, ...own] : others,
        ...(name && { name }),
    };
}

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

const KINDS: readonly Region['kind'][] = ['country', 'state', 'natural'];

/** The best matches first: the whole name, then its start, then the start of a word. */
export function searchRegions(regions: readonly Region[], text: string, limit: number): Region[] {
    const wanted = normalize(text);
    if (wanted.length < 2) return [];
    return regions
        .flatMap((region) => {
            const name = normalize(region.name);
            const rank =
                name === wanted
                    ? 0
                    : name.startsWith(wanted)
                      ? 1
                      : name.split(/[\s-]+/).some((word) => word.startsWith(wanted))
                        ? 2
                        : 3;
            return rank === 3 ? [] : [{ region, order: rank * 10 + KINDS.indexOf(region.kind) }];
        })
        .sort((a, b) => a.order - b.order || a.region.name.length - b.region.name.length)
        .slice(0, limit)
        .map(({ region }) => region);
}

/** A place inside of an area that stands for the whole of it: the middle of its largest part. */
export function middleOf(polygons: AreaTarget['polygons']): Place {
    const sizes = polygons.map(([outline = []]) => {
        const lngs = outline.map(([lng]) => lng);
        const lats = outline.map(([, lat]) => lat);
        const [west, east] = [Math.min(...lngs), Math.max(...lngs)];
        const [south, north] = [Math.min(...lats), Math.max(...lats)];
        return { west, east, south, north, size: (east - west) * (north - south) };
    });
    const [largest] = sizes.sort((a, b) => b.size - a.size);
    if (!largest) return { lat: 0, lng: 0 };
    const at = (x: number, y: number): Place => {
        const lng = largest.west + (largest.east - largest.west) * x;
        const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180;
        return { lat: largest.south + (largest.north - largest.south) * y, lng: wrapped };
    };
    const steps = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9];
    const candidates = steps.flatMap((y) => steps.map((x) => at(x, y)));
    return candidates.find((place) => isInArea(place, { polygons })) ?? at(0.5, 0.5);
}
