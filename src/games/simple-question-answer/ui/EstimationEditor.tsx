import {
    isMeasured,
    preselectedUnit,
    unitsOf,
    unitSymbol,
    UNIT_TYPES,
    type UnitType,
} from '@/domain/numbers/units.ts';
import { ChecklistDropdown, Dropdown, TextField } from '@/presentation/widgets/Fields.tsx';
import { NumberField } from '@/presentation/widgets/NumberField.tsx';
import { useTexts } from '@/presentation/i18n/texts.ts';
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

/** What is estimated, and how players can write it. */
export function EstimationEditor({ values, onChange }: EstimationEditorProps) {
    const t = useGameTexts();
    const unitType = common(values, (value) => value.unitType);
    const unit = common(values, (value) => value.unit ?? '');
    const maxDecimals = common(values, (value) => value.maxDecimals ?? null);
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
        <div className={styles.columns}>
            <Dropdown
                label={t('editor.unitType')}
                value={unitType.value}
                isMixed={unitType.isMixed}
                options={UNIT_TYPES.map((type) => ({ value: type, label: t(`unitTypes.${type}`) }))}
                onChange={changeUnitType}
            />
            {!unitType.isMixed && isMeasured(unitType.value) && (
                <>
                    <Dropdown
                        label={t('editor.unit')}
                        value={unit.value}
                        isMixed={unit.isMixed}
                        options={options}
                        onChange={changeUnit}
                    />
                    <AllowedUnits values={values} options={options} onChange={onChange} />
                </>
            )}
            {!unitType.isMixed && unitType.value === 'custom' && (
                <TextField
                    name="unit"
                    label={t('editor.customUnit')}
                    hint={t('editor.customUnitHint')}
                    value={unit.value}
                    isMixed={unit.isMixed}
                    onChange={changeUnit}
                />
            )}
            {(unitType.isMixed || unitType.value !== 'date') && (
                <NumberField
                    name="maxDecimals"
                    label={t('editor.maxDecimals')}
                    hint={t('editor.maxDecimalsHint')}
                    value={maxDecimals.value}
                    isMixed={maxDecimals.isMixed}
                    maxDecimals={0}
                    accepts={(value) => value === null || (value >= 0 && value <= MAX_DECIMALS)}
                    refusedText={t('editor.maxDecimalsRange', { max: MAX_DECIMALS })}
                    onChange={(changed) =>
                        onChange(({ maxDecimals: _old, ...value }) =>
                            changed === null ? value : { ...value, maxDecimals: changed },
                        )
                    }
                />
            )}
        </div>
    );
}

interface AllowedUnitsProps extends EstimationEditorProps {
    options: readonly { value: string; label: string }[];
}

const isFilter = (value: string): value is UnitFilter => (UNIT_FILTERS as readonly string[]).includes(value);

/** A filter chooses its units, also if they change later. Changing a single unit replaces the filter. */
function AllowedUnits({ values, options, onChange }: AllowedUnitsProps) {
    const t = useGameTexts();
    const appTexts = useTexts();
    const [first] = values;
    const { isMixed } = common(values, (value) => value.allowedUnits ?? 'all');
    if (!first) return null;
    const { allowedUnits = 'all', unitType } = first;
    const allowed = allowedUnitsOf(first);

    const change = (chosen: string, isChecked: boolean) => {
        if (isFilter(chosen)) {
            // Without the filter, its units stay selected.
            onChange((value) => ({ ...value, allowedUnits: isChecked ? chosen : allowedUnitsOf(value) }));
            return;
        }
        onChange((value) => {
            const others = allowedUnitsOf(value).filter((unit) => unit !== chosen);
            return { ...value, allowedUnits: isChecked ? [...others, chosen] : others };
        });
    };
    const text = isMixed
        ? appTexts('common.multiple')
        : Array.isArray(allowedUnits)
          ? allowed.map((unit) => unitSymbol(unitType, unit)).join(', ') || t('editor.noUnits')
          : t(`editor.unitFilters.${allowedUnits}`);

    return (
        <ChecklistDropdown
            name="allowedUnits"
            label={t('editor.allowedUnits')}
            text={text}
            groups={[
                UNIT_FILTERS.filter((filter) => unitsOfFilter(first, filter).length > 0).map((filter) => ({
                    value: filter,
                    label: t(`editor.unitFilters.${filter}`),
                    checked: !isMixed && allowedUnits === filter,
                })),
                options.map(({ value, label }) => ({
                    value,
                    label,
                    checked: !isMixed && allowed.includes(value),
                })),
            ]}
            onChange={change}
        />
    );
}
