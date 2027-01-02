import { expect, it } from 'vitest';
import { formatUnitValue, hasFittingUnit } from './unitValues.ts';

it('writes values with their unit', () => {
    expect(formatUnitValue(1234, { unitType: 'length', unit: 'kilometer' })).toBe('1 234 km');
    expect(formatUnitValue(1979, { unitType: 'year' })).toBe('1979');
    expect(formatUnitValue(1979, { unitType: 'number' })).toBe('1 979');
    expect(formatUnitValue(3, { unitType: 'custom', unit: 'goals' })).toBe('3 goals');
    expect(formatUnitValue('2026-12-24', { unitType: 'date' })).toBe('24 December 2026');
});

it('only accepts units of the same type', () => {
    expect(hasFittingUnit({ unitType: 'length', unit: 'meter' })).toBe(true);
    expect(hasFittingUnit({ unitType: 'length', unit: 'kilogram' })).toBe(false);
    expect(hasFittingUnit({ unitType: 'length' })).toBe(false);
    expect(hasFittingUnit({ unitType: 'custom' })).toBe(true);
});
