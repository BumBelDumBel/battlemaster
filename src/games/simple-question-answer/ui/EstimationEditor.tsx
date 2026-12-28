import type { ReactNode } from 'react';
import {
    isMeasured,
    preselectedUnit,
    unitsOf,
    unitSymbol,
    UNIT_TYPES,
    type UnitType,
} from '@/domain/numbers/units.ts';
import { FieldRow } from '@/presentation/widgets/Card.tsx';
import { ChipGroup, ChoiceField, ToggleChip } from '@/presentation/widgets/Choices.tsx';
import { Dropdown, TextField } from '@/presentation/widgets/Fields.tsx';
import { allowedUnitsOf, unitsOfFilter } from '../logic/judging.ts';
import { MAX_DECIMALS, UNIT_FILTERS, type EstimationType, type UnitFilter } from '../logic/schema.ts';
import { common } from './common.ts';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';
import { useUnitOptions } from './useUnitOptions.ts';

interface EstimationEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly EstimationType[];
    onChange(change: (value: EstimationType) => EstimationType): void;
}

interface QuantityEditorProps extends EstimationEditorProps {
    /** The field for the answer, as its unit is chosen here. */
    children: ReactNode;
}

/** What is estimated, and the unit of the answer. */
export function QuantityEditor({ values, onChange, children }: QuantityEditorProps) {
    const t = useGameTexts();
    const unitType = common(values, (value) => value.unitType);
    const unit = common(values, (value) => value.unit ?? '');
    const options = useUnitOptions(unitsOf(unitType.value));

    const changeUnitType = (chosen: UnitType) => {
        const preselected = preselectedUnit(chosen);
        onChange((value) => {
            if (value.unitType === chosen) return value;
            const { unit: _unit, allowedUnits: _allowed, ...rest } = value;
            return {
                ...rest,
                unitType: chosen,
                ...(preselected !== undefined && { unit: preselected, allowedUnits: 'answerUnit' }),
            };
        });
    };
    const changeUnit = (changed: string) => onChange((value) => ({ ...value, unit: changed }));

    return (
        <FieldRow>
            <Dropdown
                label={t('editor.unitType')}
                value={unitType.value}
                isMixed={unitType.isMixed}
                options={UNIT_TYPES.map((type) => ({ value: type, label: t(`unitTypes.${type}`) }))}
                onChange={changeUnitType}
            />
            {!unitType.isMixed && isMeasured(unitType.value) && (
                <Dropdown
                    label={t('editor.unit')}
                    value={unit.value}
                    isMixed={unit.isMixed}
                    options={options}
                    onChange={changeUnit}
                />
            )}
            {!unitType.isMixed && unitType.value === 'custom' && (
                <TextField
                    name="unit"
                    label={t('editor.customUnit')}
                    placeholder={t('editor.customUnitExample')}
                    value={unit.value}
                    isMixed={unit.isMixed}
                    onChange={changeUnit}
                />
            )}
            {children}
        </FieldRow>
    );
}

const NO_LIMIT = 'none';

/** What players can enter. Dates have nothing to choose from. */
export function EstimationInputEditor({ values, onChange }: EstimationEditorProps) {
    const t = useGameTexts();
    const unitType = common(values, (value) => value.unitType);
    const maxDecimals = common(values, (value) => value.maxDecimals ?? null);
    if (!unitType.isMixed && unitType.value === 'date') return null;
    return (
        <>
            {!unitType.isMixed && isMeasured(unitType.value) && (
                <AllowedUnits values={values} onChange={onChange} />
            )}
            <div className={styles.narrow}>
                <Dropdown
                    name="maxDecimals"
                    label={t('editor.maxDecimals')}
                    hint={t('editor.maxDecimalsHint')}
                    value={maxDecimals.value === null ? NO_LIMIT : String(maxDecimals.value)}
                    isMixed={maxDecimals.isMixed}
                    options={[
                        ...Array.from({ length: MAX_DECIMALS + 1 }, (_, count) => ({
                            value: String(count),
                            label: t('editor.decimals', { count }),
                        })),
                        { value: NO_LIMIT, label: t('editor.anyDecimals') },
                    ]}
                    onChange={(chosen) =>
                        onChange(({ maxDecimals: _old, ...value }) =>
                            chosen === NO_LIMIT ? value : { ...value, maxDecimals: Number(chosen) },
                        )
                    }
                />
            </div>
        </>
    );
}

/** Units that are chosen one by one, instead of by a filter. */
const OWN = 'own';

/** A filter chooses its units, also if they change later. Changing a single unit replaces the filter. */
function AllowedUnits({ values, onChange }: EstimationEditorProps) {
    const t = useGameTexts();
    const [first] = values;
    const options = useUnitOptions(unitsOf(first?.unitType ?? 'number'));
    const { isMixed } = common(values, (value) => value.allowedUnits ?? 'all');
    if (!first) return null;
    const { allowedUnits = 'all', unitType } = first;
    const allowed = allowedUnitsOf(first);
    const filters = UNIT_FILTERS.filter((filter) => unitsOfFilter(first, filter).length > 0);

    return (
        <div className={styles.units}>
            <ChoiceField<UnitFilter | typeof OWN>
                name="allowedUnits"
                label={t('editor.allowedUnits')}
                value={Array.isArray(allowedUnits) ? OWN : allowedUnits}
                isMixed={isMixed}
                options={[...filters, OWN].map((value) => ({
                    value: value as UnitFilter | typeof OWN,
                    label: t(`editor.unitFilters.${value as UnitFilter | typeof OWN}`),
                }))}
                onChange={(chosen) =>
                    onChange((value) => ({
                        ...value,
                        // Without a filter, its units stay selected.
                        allowedUnits: chosen === OWN ? allowedUnitsOf(value) : chosen,
                    }))
                }
            />
            <ChipGroup label={t('editor.allowedUnits')}>
                {options.map(({ value: unit, label }) => (
                    <ToggleChip
                        key={unit}
                        label={label}
                        text={unitSymbol(unitType, unit)}
                        checked={!isMixed && allowed.includes(unit)}
                        onChange={(isChecked) =>
                            onChange((value) => {
                                const others = allowedUnitsOf(value).filter((other) => other !== unit);
                                return { ...value, allowedUnits: isChecked ? [...others, unit] : others };
                            })
                        }
                    />
                ))}
            </ChipGroup>
        </div>
    );
}
