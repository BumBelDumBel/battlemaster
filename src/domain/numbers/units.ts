/** Units for estimated numbers, and the conversion between them. */

interface Unit {
    /** value in base unit = value * factor + offset */
    factor: number;
    offset?: number;
    symbol: string;
}

const DAY = 24 * 60 * 60;

export const UNITS = {
    length: {
        millimeter: { factor: 0.001, symbol: 'mm' },
        centimeter: { factor: 0.01, symbol: 'cm' },
        meter: { factor: 1, symbol: 'm' },
        kilometer: { factor: 1000, symbol: 'km' },
        lightyear: { factor: 9_460_730_472_580_800, symbol: 'ly' },
    },
    time: {
        millisecond: { factor: 0.001, symbol: 'ms' },
        second: { factor: 1, symbol: 's' },
        minute: { factor: 60, symbol: 'min' },
        hour: { factor: 60 * 60, symbol: 'h' },
        day: { factor: DAY, symbol: 'd' },
        week: { factor: 7 * DAY, symbol: 'wk' },
        year: { factor: 365.25 * DAY, symbol: 'yr' },
    },
    weight: {
        milligram: { factor: 0.000001, symbol: 'mg' },
        gram: { factor: 0.001, symbol: 'g' },
        kilogram: { factor: 1, symbol: 'kg' },
        tonne: { factor: 1000, symbol: 't' },
    },
    temperature: {
        celsius: { factor: 1, offset: 273.15, symbol: '°C' },
        fahrenheit: { factor: 5 / 9, offset: 459.67 * (5 / 9), symbol: '°F' },
        kelvin: { factor: 1, symbol: 'K' },
    },
    area: {
        squareCentimeter: { factor: 0.0001, symbol: 'cm²' },
        squareMeter: { factor: 1, symbol: 'm²' },
        hectare: { factor: 10_000, symbol: 'ha' },
        squareKilometer: { factor: 1_000_000, symbol: 'km²' },
    },
    volume: {
        milliliter: { factor: 0.001, symbol: 'ml' },
        liter: { factor: 1, symbol: 'l' },
        cubicMeter: { factor: 1000, symbol: 'm³' },
    },
    speed: {
        meterPerSecond: { factor: 1, symbol: 'm/s' },
        kilometerPerHour: { factor: 1 / 3.6, symbol: 'km/h' },
        milePerHour: { factor: 0.44704, symbol: 'mph' },
    },
} as const satisfies Record<string, Record<string, Unit>>;

export type MeasuredUnitType = keyof typeof UNITS;
export type UnitType = 'number' | 'custom' | MeasuredUnitType;

export const MEASURED_UNIT_TYPES = Object.keys(UNITS) as MeasuredUnitType[];
export const UNIT_TYPES: readonly UnitType[] = ['number', 'custom', ...MEASURED_UNIT_TYPES];

/** The unit that is selected before the user chooses one. It says nothing about the solution. */
const PRESELECTED_UNITS: Record<MeasuredUnitType, string> = {
    length: 'meter',
    time: 'second',
    weight: 'kilogram',
    temperature: 'celsius',
    area: 'squareMeter',
    volume: 'liter',
    speed: 'meterPerSecond',
};

export function isMeasured(type: UnitType): type is MeasuredUnitType {
    return type in UNITS;
}

export function unitsOf(type: UnitType): string[] {
    return isMeasured(type) ? Object.keys(UNITS[type]) : [];
}

export function preselectedUnit(type: UnitType): string | undefined {
    return isMeasured(type) ? PRESELECTED_UNITS[type] : undefined;
}

export function isUnitOf(type: UnitType, unit: string | undefined): boolean {
    return isMeasured(type) && unit !== undefined && Object.hasOwn(UNITS[type], unit);
}

function findUnit(type: UnitType, unit: string | undefined): Unit | undefined {
    if (!isMeasured(type) || unit === undefined || !isUnitOf(type, unit)) return undefined;
    return (UNITS[type] as Record<string, Unit>)[unit];
}

/** The short form of a unit, or the label itself for custom units. */
export function unitSymbol(type: UnitType, unit: string | undefined): string {
    return findUnit(type, unit)?.symbol ?? (type === 'custom' ? (unit ?? '') : '');
}

export interface Quantity {
    value: number;
    unit?: string | undefined;
}

function toBase(type: UnitType, { value, unit }: Quantity): number {
    const { factor, offset = 0 } = findUnit(type, unit) ?? { factor: 1 };
    return value * factor + offset;
}

export function convert(type: UnitType, quantity: Quantity, targetUnit: string | undefined): number {
    if (quantity.unit === targetUnit) return quantity.value;
    const { factor, offset = 0 } = findUnit(type, targetUnit) ?? { factor: 1 };
    return (toBase(type, quantity) - offset) / factor;
}

/** The distance between two quantities, measured in the base unit. */
export function distance(type: UnitType, a: Quantity, b: Quantity): number {
    if (a.unit === b.unit) return Math.abs(a.value - b.value) * (findUnit(type, a.unit)?.factor ?? 1);

    const baseA = toBase(type, a);
    const baseB = toBase(type, b);
    const difference = Math.abs(baseA - baseB);
    // "110 cm" is exactly "1.1 m", but the conversion is off by the last binary digit.
    const roundingError = 16 * Number.EPSILON * Math.max(Math.abs(baseA), Math.abs(baseB));
    return difference <= roundingError ? 0 : difference;
}

/** Distances that only differ by rounding errors count as equal. */
export function isSameDistance(a: number, b: number): boolean {
    return a === b || Math.abs(a - b) < 1e-9 * Math.max(a, b);
}
