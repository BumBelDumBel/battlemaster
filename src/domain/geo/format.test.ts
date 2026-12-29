import { describe, expect, it } from 'vitest';
import { formatDistance, formatPlace, parsePlace } from './format.ts';

describe('distances', () => {
    it.each([
        [0.0001, '1 m'],
        [0.35, '350 m'],
        [0.9999, '1 km'],
        [12.34, '12.3 km'],
        [99.96, '100 km'],
        [877.46, '877 km'],
    ])('%d is shown as %s', (kilometers, text) => expect(formatDistance(kilometers)).toBe(text));
});

describe('coordinates', () => {
    it('are shown with directions', () => {
        expect(formatPlace({ lat: 30.3285, lng: 35.4444 })).toBe('30.33° N, 35.44° E');
        expect(formatPlace({ lat: -13.7, lng: -172 })).toBe('13.70° S, 172.00° W');
    });

    it.each([
        ['30.3285, 35.4444', 30.3285, 35.4444],
        ['-13.7,-172', -13.7, -172],
        ['30.3285° N, 35.4444° E', 30.3285, 35.4444],
        ['13.7 S 172 W', -13.7, -172],
        ['30°19\'42.6"N 35°26\'39.8"E', 30.3285, 35.4444],
        ['13°42′S, 172°W', -13.7, -172],
    ])('%s can be read', (text, lat, lng) => {
        const place = parsePlace(text);
        expect(place?.lat).toBeCloseTo(lat, 4);
        expect(place?.lng).toBeCloseTo(lng, 4);
    });

    it.each(['', 'Petra', '30.3', '95, 10', '10, 190', '1, 2, 3'])('%s is refused', (text) =>
        expect(parsePlace(text)).toBeNull(),
    );
});
