import { isMeasured, preselectedUnit, UNIT_TYPES, unitsOf, type UnitType } from '@/domain/numbers/units.ts';
import { Checkbox, Dropdown, TextField } from '@/presentation/widgets/Fields.tsx';
import { DEFAULT_ANSWER_TYPES } from '../logic/editing.ts';
import type { AnswerType, EstimationType } from '../logic/schema.ts';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';
import { useUnitOptions } from './useUnitOptions.ts';

interface AnswerTypeEditorProps {
    value: AnswerType;
    onChange(answerType: AnswerType): void;
}

/** The answer type with all of its options. Used for rounds and for the defaults. */
export function AnswerTypeEditor({ value, onChange }: AnswerTypeEditorProps) {
    const t = useGameTexts();
    const types = Object.keys(DEFAULT_ANSWER_TYPES) as AnswerType['type'][];
    return (
        <div className={styles.options}>
            <Dropdown
                label={t('editor.answerType')}
                value={value.type}
                options={types.map((type) => ({ value: type, label: t(`answerTypes.${type}`) }))}
                onChange={(type) => onChange(DEFAULT_ANSWER_TYPES[type])}
            />
            {value.type === 'buzzer' && (
                <>
                    <Checkbox
                        label={t('editor.openAgain')}
                        checked={value.openAgain}
                        onChange={(openAgain) => onChange({ ...value, openAgain })}
                    />
                    {value.openAgain && (
                        <Checkbox
                            label={t('editor.bannedAfterWrong')}
                            checked={value.bannedAfterWrong}
                            onChange={(bannedAfterWrong) => onChange({ ...value, bannedAfterWrong })}
                        />
                    )}
                </>
            )}
            {value.type === 'estimation' && <UnitEditor value={value} onChange={onChange} />}
        </div>
    );
}

function UnitEditor({ value, onChange }: { value: EstimationType; onChange(type: EstimationType): void }) {
    const t = useGameTexts();
    const options = useUnitOptions(unitsOf(value.unitType));

    const changeUnitType = (unitType: UnitType) => {
        const unit = preselectedUnit(unitType);
        onChange({ type: 'estimation', unitType, ...(unit !== undefined && { unit }) });
    };

    return (
        <div className={styles.columns}>
            <Dropdown
                label={t('editor.unitType')}
                value={value.unitType}
                options={UNIT_TYPES.map((type) => ({ value: type, label: t(`unitTypes.${type}`) }))}
                onChange={changeUnitType}
            />
            {isMeasured(value.unitType) && (
                <Dropdown
                    label={t('editor.unit')}
                    value={value.unit ?? ''}
                    options={options}
                    onChange={(unit) => onChange({ ...value, unit })}
                />
            )}
            {value.unitType === 'custom' && (
                <TextField
                    name="unit"
                    label={t('editor.customUnit')}
                    hint={t('editor.customUnitHint')}
                    value={value.unit ?? ''}
                    onChange={(unit) => onChange({ ...value, unit })}
                />
            )}
        </div>
    );
}
