import { useState, type ReactNode } from 'react';
import { isMeasured, preselectedUnit, unitsOf, unitSymbol } from '@/domain/numbers/units.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { Dropdown, FixedField, TextField } from '@/presentation/widgets/Fields.tsx';
import { NumberField } from '@/presentation/widgets/NumberField.tsx';
import { MAX_ANSWER_LENGTH, type GivenAnswer } from '../logic/round.ts';
import type { AnswerType, EstimationType } from '../logic/schema.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';
import { useDraft } from './useDraft.ts';
import { useUnitOptions } from './useUnitOptions.ts';

interface AnswerFormProps {
    answerType: AnswerType;
    /** What the host knows about the text in the field. */
    draft: GivenAnswer | null;
    onDraft(answer: GivenAnswer | null): void;
    onLogIn(answer: GivenAnswer): void;
}

export function AnswerForm({ answerType, ...rest }: AnswerFormProps) {
    if (answerType.type === 'estimation') return <EstimationForm type={answerType} {...rest} />;
    return <TextForm {...rest} />;
}

type FormProps = Omit<AnswerFormProps, 'answerType'>;

function TextForm({ draft, onDraft, onLogIn }: FormProps) {
    const t = useGameTexts();
    const [text, setText] = useState(draft && 'text' in draft ? draft.text : '');
    const answer = text.trim() ? { text: text.trim() } : null;
    useDraft(answer, draft, onDraft);
    return (
        <Form answer={answer} onLogIn={onLogIn}>
            <TextField
                label={t('play.yourAnswer')}
                value={text}
                onChange={setText}
                maxLength={MAX_ANSWER_LENGTH}
                autoFocus
            />
        </Form>
    );
}

function EstimationForm({ type, draft, onDraft, onLogIn }: FormProps & { type: EstimationType }) {
    const t = useGameTexts();
    const known = draft && 'value' in draft ? draft : null;
    const [value, setValue] = useState<number | null>(known?.value ?? null);
    const [unit, setUnit] = useState(known?.unit ?? preselectedUnit(type.unitType));
    const options = useUnitOptions(unitsOf(type.unitType));
    const answer = value === null ? null : { value, ...(unit !== undefined && { unit }) };
    useDraft(answer, draft, onDraft);
    return (
        <Form answer={answer} onLogIn={onLogIn}>
            <div
                className={styles.estimation}
                data-unit={
                    type.unitType === 'number' ? undefined : type.unitType === 'custom' ? 'fixed' : 'choice'
                }
            >
                <NumberField label={t('play.yourAnswer')} value={value} onChange={setValue} />
                {type.unitType === 'custom' && <FixedField label={t('play.unit')} text={type.unit ?? ''} />}
                {isMeasured(type.unitType) && unit !== undefined && (
                    <Dropdown
                        label={t('play.unit')}
                        value={unit}
                        shortText={unitSymbol(type.unitType, unit)}
                        options={options}
                        onChange={setUnit}
                    />
                )}
            </div>
        </Form>
    );
}

interface FormFrameProps {
    answer: GivenAnswer | null;
    onLogIn(answer: GivenAnswer): void;
    children: ReactNode;
}

function Form({ answer, onLogIn, children }: FormFrameProps) {
    const t = useGameTexts();
    return (
        <form
            className={styles.form}
            onSubmit={(event) => {
                event.preventDefault();
                if (answer) onLogIn(answer);
            }}
        >
            {children}
            <Button type="submit" look="primary" size="large" disabled={!answer}>
                {t('play.logIn')}
            </Button>
        </form>
    );
}
