import { isMeasured, preselectedUnit, UNIT_TYPES, unitsOf, type UnitType } from '@/domain/numbers/units.ts';
import { Checkbox, Dropdown, TextField } from '@/presentation/widgets/Fields.tsx';
import { DEFAULT_ANSWER_TYPES } from '../logic/editing.ts';
import type { AnswerType, EstimationType } from '../logic/schema.ts';
import { common } from './common.ts';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';
import { useUnitOptions } from './useUnitOptions.ts';

interface AnswerTypeEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly AnswerType[];
    /** The change applies to every value. */
    onChange(change: (value: AnswerType) => AnswerType): void;
}

/** The answer type with all of its options. Used for rounds and for the defaults. */
export function AnswerTypeEditor({ values, onChange }: AnswerTypeEditorProps) {
    const t = useGameTexts();
    const types = Object.keys(DEFAULT_ANSWER_TYPES) as AnswerType['type'][];
    const { value: type, isMixed } = common(values, (value) => value.type);
    const buzzers = values.filter((value) => value.type === 'buzzer');
    const estimations = values.filter((value) => value.type === 'estimation');
    const openAgain = common(buzzers, (value) => value.openAgain);
    const bannedAfterWrong = common(buzzers, (value) => value.bannedAfterWrong);
    const autoStartTimer = common(buzzers, (value) => value.autoStartTimer ?? false);
    return (
        <div className={styles.options}>
            <Dropdown
                label={t('editor.answerType')}
                value={type}
                isMixed={isMixed}
                options={types.map((option) => ({ value: option, label: t(`answerTypes.${option}`) }))}
                // Rounds that already have this type keep their options.
                onChange={(chosen) =>
                    onChange((value) => (value.type === chosen ? value : DEFAULT_ANSWER_TYPES[chosen]))
                }
            />
            {!isMixed && type === 'buzzer' && (
                <>
                    <Checkbox
                        label={t('editor.openAgain')}
                        checked={openAgain.value}
                        isMixed={openAgain.isMixed}
                        onChange={(checked) =>
                            onChange((value) =>
                                value.type === 'buzzer' ? { ...value, openAgain: checked } : value,
                            )
                        }
                    />
                    {(openAgain.value || openAgain.isMixed) && (
                        <Checkbox
                            label={t('editor.bannedAfterWrong')}
                            checked={bannedAfterWrong.value}
                            isMixed={bannedAfterWrong.isMixed}
                            onChange={(checked) =>
                                onChange((value) =>
                                    value.type === 'buzzer' ? { ...value, bannedAfterWrong: checked } : value,
                                )
                            }
                        />
                    )}
                    <Checkbox
                        label={t('editor.autoStartTimer')}
                        checked={autoStartTimer.value}
                        isMixed={autoStartTimer.isMixed}
                        onChange={(checked) =>
                            onChange((value) =>
                                value.type === 'buzzer' ? { ...value, autoStartTimer: checked } : value,
                            )
                        }
                    />
                </>
            )}
            {!isMixed && type === 'estimation' && (
                <UnitEditor
                    values={estimations}
                    onChange={(change) =>
                        onChange((value) => (value.type === 'estimation' ? change(value) : value))
                    }
                />
            )}
        </div>
    );
}

interface UnitEditorProps {
    values: readonly EstimationType[];
    onChange(change: (value: EstimationType) => EstimationType): void;
}

function UnitEditor({ values, onChange }: UnitEditorProps) {
    const t = useGameTexts();
    const unitType = common(values, (value) => value.unitType);
    const unit = common(values, (value) => value.unit ?? '');
    const options = useUnitOptions(unitsOf(unitType.value));

    const changeUnitType = (chosen: UnitType) => {
        const preselected = preselectedUnit(chosen);
        const changed: EstimationType = {
            type: 'estimation',
            unitType: chosen,
            ...(preselected !== undefined && { unit: preselected }),
        };
        onChange((value) => (value.unitType === chosen ? value : changed));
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
                    hint={t('editor.customUnitHint')}
                    value={unit.value}
                    isMixed={unit.isMixed}
                    onChange={changeUnit}
                />
            )}
        </div>
    );
}
