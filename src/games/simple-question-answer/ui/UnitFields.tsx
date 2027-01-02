import { isMeasured, unitsOf, type UnitType } from '@/domain/numbers/units.ts';
import { Dropdown, TextField } from '@/presentation/widgets/Fields.tsx';
import type { CommonValue } from './common.ts';
import { useGameTexts } from './texts.ts';
import { useUnitOptions } from './useUnitOptions.ts';

interface UnitFieldsProps<Type extends UnitType> {
    unitTypes: readonly Type[];
    unitType: CommonValue<Type>;
    unit: CommonValue<string>;
    onUnitType(unitType: Type): void;
    onUnit(unit: string): void;
}

/** What is asked for, and the unit of the solution. */
export function UnitFields<Type extends UnitType>({
    unitTypes,
    unitType,
    unit,
    onUnitType,
    onUnit,
}: UnitFieldsProps<Type>) {
    const t = useGameTexts();
    const options = useUnitOptions(unitsOf(unitType.value));
    return (
        <>
            <Dropdown
                label={t('editor.unitType')}
                value={unitType.value}
                isMixed={unitType.isMixed}
                options={unitTypes.map((type) => ({ value: type, label: t(`unitTypes.${type}`) }))}
                onChange={onUnitType}
            />
            {!unitType.isMixed && isMeasured(unitType.value) && (
                <Dropdown
                    label={t('editor.unit')}
                    value={unit.value}
                    isMixed={unit.isMixed}
                    options={options}
                    onChange={onUnit}
                />
            )}
            {!unitType.isMixed && unitType.value === 'custom' && (
                <TextField
                    name="unit"
                    label={t('editor.customUnit')}
                    placeholder={t('editor.customUnitExample')}
                    value={unit.value}
                    isMixed={unit.isMixed}
                    onChange={onUnit}
                />
            )}
        </>
    );
}
