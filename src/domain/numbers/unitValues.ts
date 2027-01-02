import { formatDate } from './dates.ts';
import { formatNumber } from './numberFormat.ts';
import { isMeasured, isUnitOf, unitSymbol, type UnitType } from './units.ts';

/** A number with a unit, or a date. Which one it is depends on the unit type. */
export type UnitValue = number | string;

export interface WithUnit {
    unitType: UnitType;
    /** Only for units of measurement, and for a custom unit, where it is the label itself. */
    unit?: string | undefined;
}

export const hasFittingUnit = ({ unitType, unit }: WithUnit) =>
    !isMeasured(unitType) || isUnitOf(unitType, unit);

/** Adds the short form of the unit to a number that is already formatted. */
export function addUnit(number: string, { unitType, unit }: WithUnit): string {
    const symbol = unitSymbol(unitType, unit);
    return symbol ? `${number} ${symbol}` : number;
}

/** E.g. `1 234 km`, `1979` or `24 December 2026`. */
export function formatUnitValue(value: UnitValue, type: WithUnit): string {
    if (typeof value === 'string') return formatDate(value);
    // Years are the only numbers without grouping.
    return addUnit(formatNumber(value, type.unitType !== 'year'), type);
}
