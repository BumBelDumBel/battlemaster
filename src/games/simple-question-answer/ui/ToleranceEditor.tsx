import { useState, type ReactNode } from 'react';
import { formatNumber, parseNumber } from '@/domain/numbers/numberFormat.ts';
import { isGrowing } from '@/domain/numbers/tolerance.ts';
import { preselectedUnit } from '@/domain/numbers/units.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { FieldRow } from '@/presentation/widgets/Card.tsx';
import { ChoiceField } from '@/presentation/widgets/Choices.tsx';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import {
    BUZZ_AGAIN,
    MAX_TOLERANCES,
    STEP_STARTS,
    TOLERANCE_UNIT_TYPES,
    type ToleranceType,
    type ToleranceUnitType,
} from '../logic/schema.ts';
import { common, type CommonValue } from './common.ts';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';
import { UnitFields } from './UnitFields.tsx';

interface ToleranceEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly ToleranceType[];
    onChange(change: (value: ToleranceType) => ToleranceType): void;
    /** Fills the steps of every round depending on its solution. Missing if there is none. */
    onSuggest?: (() => void) | undefined;
    /** The field for the answer. */
    children: ReactNode;
}

/** The answer with its unit, how far guesses can be off, and what happens after a wrong one. */
export function ToleranceEditor({ values, onChange, onSuggest, children }: ToleranceEditorProps) {
    const t = useGameTexts();
    const unitType = common(values, (value) => value.unitType);
    const start = common(values, (value) => value.start);
    const buzzAgain = common(values, (value) => value.buzzAgain);

    const changeUnitType = (chosen: ToleranceUnitType) => {
        const preselected = preselectedUnit(chosen);
        onChange((value) => {
            if (value.unitType === chosen) return value;
            const { unit: _unit, ...rest } = value;
            return { ...rest, unitType: chosen, ...(preselected !== undefined && { unit: preselected }) };
        });
    };

    return (
        <>
            <FieldRow>
                <UnitFields
                    unitTypes={TOLERANCE_UNIT_TYPES}
                    unitType={unitType}
                    unit={common(values, (value) => value.unit ?? '')}
                    onUnitType={changeUnitType}
                    onUnit={(unit) => onChange((value) => ({ ...value, unit }))}
                />
                {children}
            </FieldRow>
            <div className={styles.tolerances}>
                <TolerancesField
                    {...common(values, ({ steps }) => steps)}
                    onChange={(steps) => onChange((value) => ({ ...value, steps }))}
                />
                {/* A few percent of a year would be decades. */}
                {(unitType.isMixed || unitType.value !== 'year') && (
                    <Button
                        disabled={onSuggest === undefined}
                        title={t('tolerance.suggestHint')}
                        onClick={onSuggest}
                    >
                        {t('tolerance.suggest')}
                    </Button>
                )}
            </div>
            <ChoiceField
                label={t('tolerance.start')}
                value={start.value}
                isMixed={start.isMixed}
                options={STEP_STARTS.map((value) => ({
                    value,
                    label: t(`tolerance.starts.${value}`),
                    hint: t(`tolerance.startHints.${value}`),
                }))}
                onChange={(chosen) => onChange((value) => ({ ...value, start: chosen }))}
            />
            <ChoiceField
                label={t('steps.buzzAgain')}
                value={buzzAgain.value}
                isMixed={buzzAgain.isMixed}
                options={BUZZ_AGAIN.map((value) => ({
                    value,
                    label: t(`steps.buzzAgains.${value}`),
                    hint: t(`steps.buzzAgainHints.${value}`),
                }))}
                onChange={(chosen) => onChange((value) => ({ ...value, buzzAgain: chosen }))}
            />
        </>
    );
}

/** Null if it is not a list of growing numbers. A comma is never part of a number in this app. */
function readTolerances(text: string): number[] | null {
    const numbers = text
        .split(',')
        .filter((part) => part.trim() !== '')
        .map(parseNumber);
    const isValid =
        numbers.length > 0 &&
        numbers.length <= MAX_TOLERANCES &&
        numbers.every((number) => number !== null && number >= 0);
    return isValid && isGrowing(numbers as number[]) ? (numbers as number[]) : null;
}

interface TolerancesFieldProps extends CommonValue<readonly number[]> {
    onChange(value: number[]): void;
}

/** A list that is refused is not passed on, and replaced when leaving the field. */
function TolerancesField({ value, isMixed, onChange }: TolerancesFieldProps) {
    const t = useGameTexts();
    /** What is being typed. */
    const [draft, setDraft] = useState<string | null>(null);
    const isRefused = draft !== null && readTolerances(draft) === null;
    return (
        <TextField
            label={t('tolerance.steps')}
            hint={t('tolerance.stepsHint')}
            error={isRefused ? t('tolerance.stepsWrong', { count: MAX_TOLERANCES }) : null}
            value={draft ?? value.map((number) => formatNumber(number)).join(', ')}
            isMixed={isMixed && draft === null}
            onChange={(text) => {
                setDraft(text);
                const tolerances = readTolerances(text);
                if (tolerances) onChange(tolerances);
            }}
            onBlur={() => setDraft(null)}
        />
    );
}
