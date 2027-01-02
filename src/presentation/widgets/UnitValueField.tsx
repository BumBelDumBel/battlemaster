import type { UnitType } from '@/domain/numbers/units.ts';
import type { UnitValue } from '@/domain/numbers/unitValues.ts';
import { DateField } from './Fields.tsx';
import { NumberField } from './NumberField.tsx';

interface UnitValueFieldProps {
    label: string;
    hidesLabel?: boolean;
    placeholder?: string;
    unitType: UnitType;
    value: UnitValue | undefined;
    /** Null if there is no finished value in the field. */
    onChange(value: UnitValue | null): void;
}

/** A number or a date, depending on the unit type. */
export function UnitValueField({ unitType, value, placeholder, onChange, ...field }: UnitValueFieldProps) {
    if (unitType === 'date') {
        return <DateField {...field} value={typeof value === 'string' ? value : null} onChange={onChange} />;
    }
    const isYear = unitType === 'year';
    return (
        <NumberField
            {...field}
            {...(placeholder !== undefined && { placeholder })}
            value={typeof value === 'number' ? value : null}
            isGrouped={!isYear}
            maxDecimals={isYear ? 0 : undefined}
            onChange={onChange}
        />
    );
}
