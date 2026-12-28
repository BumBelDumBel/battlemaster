/** Colors with 6 hex digits, written as `#1A2B3C`. */

const COLOR = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i;

/** Red, green and blue from 0 to 255. */
export type Rgb = readonly [number, number, number];

function parseColor(text: string): Rgb | null {
    const match = COLOR.exec(text.trim());
    if (!match) return null;
    const [red = 0, green = 0, blue = 0] = match.slice(1).map((part) => parseInt(part, 16));
    return [red, green, blue];
}

function writeColor(rgb: Rgb): string {
    const parts = rgb.map((part) => Math.round(part).toString(16).padStart(2, '0'));
    return `#${parts.join('')}`.toUpperCase();
}

/** The same spelling for the same color, or null if the text is not a color. */
export function normalizeColor(text: string): string | null {
    const rgb = parseColor(text);
    return rgb && writeColor(rgb);
}

/** The euclidean distance in the RGB color space. */
export function colorDistance(color: string, other: string): number {
    const [a, b] = [parseColor(color), parseColor(other)];
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : NaN;
}

/** Black or white, whichever has the higher contrast on this color according to WCAG. */
export function readableOn(color: string): 'black' | 'white' {
    const [red = 0, green = 0, blue = 0] = (parseColor(color) ?? []).map((part) => {
        const share = part / 255;
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? 'black' : 'white';
}

/** Hue from 0 to 360, saturation and brightness from 0 to 1. */
export interface Hsv {
    hue: number;
    saturation: number;
    brightness: number;
}

export function toHsv(color: string): Hsv {
    const [red, green, blue] = parseColor(color) ?? [0, 0, 0];
    const max = Math.max(red, green, blue);
    const range = max - Math.min(red, green, blue);
    const sector =
        range === 0
            ? 0
            : max === red
              ? (green - blue) / range
              : max === green
                ? 2 + (blue - red) / range
                : 4 + (red - green) / range;
    return {
        hue: (sector * 60 + 360) % 360,
        saturation: max === 0 ? 0 : range / max,
        brightness: max / 255,
    };
}

export function fromHsv({ hue, saturation, brightness }: Hsv): string {
    const part = (offset: number) => {
        const position = (offset + hue / 60) % 6;
        const share = Math.max(0, Math.min(position, 4 - position, 1));
        return 255 * brightness * (1 - saturation * share);
    };
    return writeColor([part(5), part(3), part(1)]);
}
