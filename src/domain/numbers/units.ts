/** Units for estimated numbers, and the conversion between them. */

/** Units that belong to neither are only offered on their own, or together with all others. */
export type UnitSystem = 'metric' | 'imperial';

interface Unit {
    /** value in base unit = value * factor + offset */
    factor: number;
    offset?: number;
    symbol: string;
    system?: UnitSystem;
}

const DAY = 24 * 60 * 60;
const NAUTICAL_MILE = 1852;
const INCH = 0.0254;
const FOOT = 0.3048;
const YARD = 0.9144;
const MILE = 1609.344;

const metric = <Symbol extends string>(factor: number, symbol: Symbol) =>
    ({ factor, symbol, system: 'metric' }) as const;
const imperial = <Symbol extends string>(factor: number, symbol: Symbol) =>
    ({ factor, symbol, system: 'imperial' }) as const;

export const UNITS = {
    length: {
        picometer: metric(1e-12, 'pm'),
        nanometer: metric(1e-9, 'nm'),
        millimeter: metric(0.001, 'mm'),
        centimeter: metric(0.01, 'cm'),
        meter: metric(1, 'm'),
        kilometer: metric(1000, 'km'),
        inch: imperial(INCH, 'in'),
        foot: imperial(FOOT, 'ft'),
        yard: imperial(YARD, 'yd'),
        mile: imperial(MILE, 'mi'),
        nauticalMile: { factor: NAUTICAL_MILE, symbol: 'nmi' },
        astronomicalUnit: { factor: 149_597_870_700, symbol: 'au' },
        lightyear: { factor: 9_460_730_472_580_800, symbol: 'ly' },
    },
    time: {
        nanosecond: { factor: 1e-9, symbol: 'ns' },
        millisecond: { factor: 0.001, symbol: 'ms' },
        second: { factor: 1, symbol: 's' },
        minute: { factor: 60, symbol: 'min' },
        hour: { factor: 60 * 60, symbol: 'h' },
        day: { factor: DAY, symbol: 'd' },
        week: { factor: 7 * DAY, symbol: 'wk' },
        year: { factor: 365.25 * DAY, symbol: 'yr' },
    },
    weight: {
        nanogram: metric(1e-12, 'ng'),
        microgram: metric(1e-9, 'µg'),
        milligram: metric(0.000001, 'mg'),
        gram: metric(0.001, 'g'),
        kilogram: metric(1, 'kg'),
        tonne: metric(1000, 't'),
        pound: imperial(0.45359237, 'lb'),
        solarMass: { factor: 1.98841e30, symbol: 'M☉' },
    },
    temperature: {
        celsius: { factor: 1, offset: 273.15, symbol: '°C', system: 'metric' },
        fahrenheit: { factor: 5 / 9, offset: 459.67 * (5 / 9), symbol: '°F', system: 'imperial' },
        kelvin: metric(1, 'K'),
    },
    area: {
        squareNanometer: metric(1e-18, 'nm²'),
        squareMillimeter: metric(0.000001, 'mm²'),
        squareCentimeter: metric(0.0001, 'cm²'),
        squareMeter: metric(1, 'm²'),
        hectare: metric(10_000, 'ha'),
        squareKilometer: metric(1_000_000, 'km²'),
        squareInch: imperial(INCH ** 2, 'in²'),
        squareFoot: imperial(FOOT ** 2, 'ft²'),
        squareYard: imperial(YARD ** 2, 'yd²'),
        squareMile: imperial(MILE ** 2, 'mi²'),
    },
    volume: {
        milliliter: metric(0.001, 'ml'),
        liter: metric(1, 'l'),
        cubicMeter: metric(1000, 'm³'),
        cubicInch: imperial(INCH ** 3 * 1000, 'in³'),
        cubicFoot: imperial(FOOT ** 3 * 1000, 'ft³'),
        cubicYard: imperial(YARD ** 3 * 1000, 'yd³'),
    },
    speed: {
        meterPerSecond: metric(1, 'm/s'),
        kilometerPerHour: metric(1 / 3.6, 'km/h'),
        kilometerPerSecond: metric(1000, 'km/s'),
        milePerHour: imperial(0.44704, 'mph'),
        knot: { factor: NAUTICAL_MILE / 3600, symbol: 'kn' },
        /** The speed of sound in normal air. */
        mach: { factor: 343, symbol: 'Ma' },
    },
    power: {
        nanowatt: metric(1e-9, 'nW'),
        microwatt: metric(1e-6, 'µW'),
        milliwatt: metric(0.001, 'mW'),
        watt: metric(1, 'W'),
        kilowatt: metric(1e3, 'kW'),
        megawatt: metric(1e6, 'MW'),
        gigawatt: metric(1e9, 'GW'),
        terawatt: metric(1e12, 'TW'),
        metricHorsepower: metric(735.49875, 'PS'),
        mechanicalHorsepower: imperial(745.69987158227, 'hp'),
    },
    data: {
        bit: { factor: 1 / 8, symbol: 'bit' },
        byte: { factor: 1, symbol: 'B' },
        kilobyte: { factor: 1e3, symbol: 'kB' },
        megabyte: { factor: 1e6, symbol: 'MB' },
        gigabyte: { factor: 1e9, symbol: 'GB' },
        terabyte: { factor: 1e12, symbol: 'TB' },
        petabyte: { factor: 1e15, symbol: 'PB' },
        exabyte: { factor: 1e18, symbol: 'EB' },
    },
} as const satisfies Record<string, Record<string, Unit>>;

export type MeasuredUnitType = keyof typeof UNITS;
/** A `year` is a whole number without grouping, negative before Christ. */
export type UnitType = 'number' | 'custom' | 'date' | 'year' | MeasuredUnitType;

export const MEASURED_UNIT_TYPES = Object.keys(UNITS) as MeasuredUnitType[];
export const UNIT_TYPES: readonly UnitType[] = ['number', 'custom', 'date', 'year', ...MEASURED_UNIT_TYPES];

/** The unit that is selected before the user chooses one. It says nothing about the solution. */
const PRESELECTED_UNITS: Record<MeasuredUnitType, string> = {
    length: 'meter',
    time: 'second',
    weight: 'kilogram',
    temperature: 'celsius',
    area: 'squareMeter',
    volume: 'liter',
    speed: 'meterPerSecond',
    power: 'watt',
    data: 'byte',
};

export function isMeasured(type: UnitType): type is MeasuredUnitType {
    return type in UNITS;
}

export function unitsOf(type: UnitType): string[] {
    return isMeasured(type) ? Object.keys(UNITS[type]) : [];
}

/** All units of a type that belong to the given system. */
export function unitsOfSystem(type: UnitType, system: UnitSystem): string[] {
    return unitsOf(type).filter((unit) => findUnit(type, unit)?.system === system);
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
