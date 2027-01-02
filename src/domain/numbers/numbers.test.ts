import { describe, expect, it } from 'vitest';
import { editNumber, formatNumber, formatRounded, parseNumber } from './numberFormat.ts';
import { convert, distance, isSameDistance, UNITS, type MeasuredUnitType } from './units.ts';

describe('formatNumber', () => {
    it.each([
        [0, '0'],
        [-0, '0'],
        [999, '999'],
        [1990, '1 990'],
        [1234567.89, '1 234 567.89'],
        [-1234.5678, '-1 234.5678'],
        [0.1, '0.1'],
        [0.0000001, '0.0000001'],
        [1e21, '1 000 000 000 000 000 000 000'],
    ])('writes %d as "%s"', (value, text) => {
        expect(formatNumber(value)).toBe(text);
    });

    it('rounds calculated values to two decimal places, but never to zero', () => {
        expect(formatRounded(0.1 + 0.2)).toBe('0.3');
        expect(formatRounded(1234.5678)).toBe('1 234.57');
        expect(formatRounded(-27.999)).toBe('-28');
        expect(formatRounded(0.0051)).toBe('0.01');
        expect(formatRounded(0.0012345)).toBe('0.0012');
        expect(formatRounded(-0.0000004567)).toBe('-4.57 × 10⁻⁷');
        expect(formatRounded(0)).toBe('0');
    });
});

describe('parseNumber', () => {
    it.each([
        ['1 234 567.89', 1234567.89],
        ['-5', -5],
        ['.5', 0.5],
        ['5.', 5],
        ['', null],
        ['-', null],
        ['.', null],
        ['1,5', null],
        ['1e5', null],
        ['abc', null],
    ])('reads "%s" as %s', (text, value) => {
        expect(parseNumber(text)).toBe(value);
    });
});

describe('editNumber', () => {
    it('groups thousands and keeps the cursor behind the same digit', () => {
        expect(editNumber('1234', 4)).toEqual({ accepted: true, text: '1 234', cursor: 5 });
        expect(editNumber('12 3499', 5)).toEqual({ accepted: true, text: '123 499', cursor: 5 });
        expect(editNumber('1 23', 1)).toEqual({ accepted: true, text: '123', cursor: 1 });
    });

    it('does not group years', () => {
        expect(editNumber('-1971', 5, 0, false)).toEqual({ accepted: true, text: '-1971', cursor: 5 });
        expect(formatNumber(1971, false)).toBe('1971');
    });

    it('does not group decimals', () => {
        expect(editNumber('1234.56789', 10)).toEqual({ accepted: true, text: '1 234.56789', cursor: 11 });
    });

    it('allows everything that can become a number', () => {
        for (const text of ['', '-', '.', '-.', '0.', '-0.0']) {
            expect(editNumber(text, text.length)).toMatchObject({ accepted: true, text });
        }
    });

    it('explains a comma and refuses everything else', () => {
        expect(editNumber('1,5', 2)).toEqual({ accepted: false, reason: 'comma' });
        for (const text of ['1a', '1-', '1.2.3', '--1']) {
            expect(editNumber(text, 1)).toEqual({ accepted: false, reason: 'invalid' });
        }
    });

    it('refuses more digits than can be calculated with', () => {
        expect(editNumber('123456789012345', 15)).toMatchObject({ accepted: true });
        expect(editNumber('1234567890123456', 16)).toMatchObject({ accepted: false });
        expect(editNumber('9460730472580800', 16)).toMatchObject({ accepted: true });
    });
});

describe('units', () => {
    it.each<[MeasuredUnitType, number, string, number, string]>([
        ['length', 1, 'lightyear', 9_460_730_472_580.8, 'kilometer'],
        ['length', 12, 'centimeter', 120, 'millimeter'],
        ['time', 1, 'year', 365.25, 'day'],
        ['time', 2, 'week', 336, 'hour'],
        ['weight', 1, 'tonne', 1e9, 'milligram'],
        ['temperature', 100, 'celsius', 212, 'fahrenheit'],
        ['temperature', -40, 'fahrenheit', -40, 'celsius'],
        ['temperature', 0, 'kelvin', -273.15, 'celsius'],
        ['area', 1, 'squareKilometer', 100, 'hectare'],
        ['volume', 1, 'cubicMeter', 1000, 'liter'],
        ['speed', 100, 'kilometerPerHour', 62.13711922, 'milePerHour'],
    ])('%s: %d %s are %d %s', (type, value, unit, expected, target) => {
        expect(convert(type, { value, unit }, target)).toBeCloseTo(expected, 7);
    });

    it('converts every unit back to the same value', () => {
        for (const [type, units] of Object.entries(UNITS)) {
            for (const from of Object.keys(units)) {
                for (const to of Object.keys(units)) {
                    const there = convert(type as MeasuredUnitType, { value: 42, unit: from }, to);
                    const back = convert(type as MeasuredUnitType, { value: there, unit: to }, from);
                    expect(back).toBeCloseTo(42, 6);
                }
            }
        }
    });

    it('sees the same length in different units as equal', () => {
        const solution = { value: 1.1, unit: 'meter' };
        expect(distance('length', { value: 110, unit: 'centimeter' }, solution)).toBe(0);
        expect(distance('length', { value: 0.0011, unit: 'kilometer' }, solution)).toBe(0);
        expect(distance('length', { value: 111, unit: 'centimeter' }, solution)).toBeCloseTo(0.01);
    });

    it('distinguishes large neighboring numbers', () => {
        expect(distance('number', { value: 123_456_789_012_345 }, { value: 123_456_789_012_346 })).toBe(1);
    });

    it('only treats distances as equal that differ by rounding errors', () => {
        expect(isSameDistance(0.1 + 0.2, 0.3)).toBe(true);
        expect(isSameDistance(0, 0)).toBe(true);
        expect(isSameDistance(0, 1e-12)).toBe(false);
        expect(isSameDistance(1, 1.00000001)).toBe(false);
    });
});
