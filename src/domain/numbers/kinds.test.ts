import { describe, expect, it } from 'vitest';
import { colorDistance, fromHsv, normalizeColor, readableOn, toHsv } from './colors.ts';
import { daysBetween, formatDate, isDate } from './dates.ts';
import { countDecimals, editNumber, formatRounded } from './numberFormat.ts';
import { convert, unitsOfSystem } from './units.ts';

describe('dates', () => {
    it('have to exist', () => {
        for (const date of ['2024-02-29', '0001-01-01', '9999-12-31']) expect(isDate(date)).toBe(true);
        for (const date of ['2026-02-29', '2026-13-01', '0000-01-01', '2026-1-1', '', 'today']) {
            expect(isDate(date)).toBe(false);
        }
    });

    it('are compared by days', () => {
        expect(daysBetween('2026-12-24', '2026-12-12')).toBe(12);
        expect(daysBetween('1999-12-31', '2000-01-01')).toBe(-1);
        // The year 50 is not 1950.
        expect(daysBetween('0051-01-01', '0050-01-01')).toBe(365);
    });

    it('are written out, without grouping the year', () => {
        expect(formatDate('2026-12-24')).toBe('24 December 2026');
    });
});

describe('colors', () => {
    it('have one spelling', () => {
        expect(normalizeColor(' 1a2b3c')).toBe('#1A2B3C');
        for (const text of ['#12345', '#GGGGGG', 'red', '']) expect(normalizeColor(text)).toBeNull();
    });

    it('are compared by their euclidean distance', () => {
        expect(colorDistance('#000000', '#030400')).toBe(5);
        expect(colorDistance('#FFFFFF', '#000000')).toBeCloseTo(441.67);
    });

    it('have a text color that can be read', () => {
        for (const color of ['#FFFFFF', '#FFFF00', '#00FF00', '#FF0000', '#808080']) {
            expect(readableOn(color)).toBe('black');
        }
        for (const color of ['#000000', '#0000FF', '#663399', '#757575']) {
            expect(readableOn(color)).toBe('white');
        }
    });

    it('survive the conversion for the selector', () => {
        for (const color of ['#1A2B3C', '#FF0000', '#00FF7F', '#808080', '#000000', '#C0FFEE']) {
            expect(fromHsv(toHsv(color))).toBe(color);
        }
    });
});

describe('units', () => {
    it.each([
        ['length', 1, 'mile', 'meter', 1609.344],
        ['length', 1, 'astronomicalUnit', 'kilometer', 149_597_870.7],
        ['area', 1, 'squareFoot', 'squareInch', 144],
        ['volume', 1, 'cubicYard', 'cubicFoot', 27],
        ['speed', 1, 'knot', 'kilometerPerHour', 1.852],
        ['speed', 1, 'mach', 'meterPerSecond', 343],
        ['data', 1, 'kilobyte', 'bit', 8000],
        ['power', 1, 'metricHorsepower', 'watt', 735.49875],
        ['weight', 1, 'pound', 'gram', 453.59237],
    ] as const)('convert %s: %d %s', (type, value, unit, target, expected) => {
        expect(convert(type, { value, unit }, target)).toBeCloseTo(expected, 6);
    });

    it('belong to a system, or to none', () => {
        expect(unitsOfSystem('length', 'imperial')).toEqual(['inch', 'foot', 'yard', 'mile']);
        expect(unitsOfSystem('power', 'metric')).toContain('metricHorsepower');
        expect(unitsOfSystem('time', 'metric')).toEqual([]);
    });
});

describe('numbers', () => {
    it('can be limited to a number of decimals', () => {
        expect(editNumber('1.25', 4, 2)).toMatchObject({ accepted: true });
        expect(editNumber('1.255', 5, 2)).toEqual({ accepted: false, reason: 'decimals' });
        expect(editNumber('1.', 2, 0)).toEqual({ accepted: false, reason: 'decimals' });
        expect([1, 1.5, 0.0000001].map(countDecimals)).toEqual([0, 1, 7]);
    });

    it('are written with an exponent if they are extremely large or small', () => {
        expect(formatRounded(1.5e21)).toBe('1.5 × 10²¹');
        expect(formatRounded(-2e-12)).toBe('-2 × 10⁻¹²');
        expect(formatRounded(999_999_999_999_999)).toBe('999 999 999 999 999');
    });
});
