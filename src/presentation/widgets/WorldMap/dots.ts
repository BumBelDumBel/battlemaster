import { measurePart, type Corner, type Target } from '@/domain/geo/targets.ts';
import { turnTo } from '@/domain/geo/shapes.ts';
import { EARTH_RADIUS } from '@/domain/geo/vectors.ts';

/** Marks for the parts of a solution that are too small to be seen. */

interface Part {
    lat: number;
    lng: number;
    /** In kilometers. */
    size: number;
    outline: readonly Corner[];
}

/** Smaller parts get a dot, in pixels. */
const MIN_VISIBLE = 12;
/** What is closer together shares a dot, in pixels. */
const MIN_DISTANCE = 24;

/** The largest ones first. Points and circles have no parts, as there is always a star in their middle. */
export function partsOf(target: Target | null): Part[] {
    if (target?.type !== 'area') return [];
    return target.polygons
        .map(([outline = []]) => ({ ...measurePart(outline), outline }))
        .sort((a, b) => b.size - a.size);
}

/** Where dots are needed. The scale depends on the latitude. */
export function dotsFor(parts: readonly Part[], kilometersPerPixel: (latitude: number) => number): Corner[] {
    const dots: Corner[] = [];
    /** Whatever is already visible, including dots. */
    const marks: Corner[] = [];
    const degree = (Math.PI / 180) * EARTH_RADIUS;
    for (const { lat, lng, size, outline } of parts) {
        const scale = kilometersPerPixel(lat);
        if (size / scale >= MIN_VISIBLE) {
            marks.push(...outline);
            continue;
        }
        const reach = (MIN_DISTANCE * scale) / degree;
        const shrink = Math.cos((lat * Math.PI) / 180);
        const isMarked = marks.some(([x, y]) => Math.hypot((turnTo(x, lng) - lng) * shrink, y - lat) < reach);
        if (isMarked) continue;
        dots.push([lng, lat]);
        marks.push([lng, lat]);
    }
    return dots;
}
