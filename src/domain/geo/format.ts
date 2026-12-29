import { formatNumber } from '../numbers/numberFormat.ts';
import type { Place } from './targets.ts';

/** In kilometers, or in meters if it is less than one. Close distances get more decimals. */
export function formatDistance(kilometers: number): string {
    if (kilometers < 0.9995) return `${formatNumber(Math.max(Math.round(kilometers * 1000), 1))} m`;
    return `${formatNumber(kilometers < 99.95 ? Math.round(kilometers * 10) / 10 : Math.round(kilometers))} km`;
}

export function formatPlace({ lat, lng }: Place): string {
    const part = (value: number, positive: string, negative: string) =>
        `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`;
    return `${part(lat, 'N', 'S')}, ${part(lng, 'E', 'W')}`;
}

const DECIMAL = /^\s*(-?\d+(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*°?\s*([EW])?\s*$/i;
const SEXAGESIMAL =
    /^\s*(\d+)\s*°\s*(?:(\d+)\s*['′’]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:"|″|”|''|′′)\s*)?([NS])\s*[,;]?\s*(\d+)\s*°\s*(?:(\d+)\s*['′’]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:"|″|”|''|′′)\s*)?([EW])\s*$/i;

/** Reads coordinates as they are copied from other maps, with the latitude first. Null if there are none. */
export function parsePlace(text: string): Place | null {
    const signOf = (letter = '') => (/[SW]/i.test(letter) ? -1 : 1);
    const check = (lat: number, lng: number) =>
        Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
    const decimal = DECIMAL.exec(text);
    if (decimal) {
        const [, lat, ns, lng, ew] = decimal;
        return check(Number(lat) * signOf(ns), Number(lng) * signOf(ew));
    }
    const parts = SEXAGESIMAL.exec(text);
    if (!parts) return null;
    const angle = (from: number) =>
        (Number(parts[from]) + Number(parts[from + 1] ?? 0) / 60 + Number(parts[from + 2] ?? 0) / 3600) *
        signOf(parts[from + 3]);
    return check(angle(1), angle(5));
}
