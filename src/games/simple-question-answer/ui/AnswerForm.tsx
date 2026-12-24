import { useState } from 'react';
import { isMeasured, preselectedUnit, unitsOf } from '@/domain/numbers/units.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { Dropdown, TextField } from '@/presentation/widgets/Fields.tsx';
import { NumberField } from '@/presentation/widgets/NumberField.tsx';
import { MAX_ANSWER_LENGTH, type GivenAnswer } from '../logic/round.ts';
import type { AnswerType, EstimationType } from '../logic/schema.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';
import { useUnitOptions } from './useUnitOptions.ts';

interface AnswerFormProps {
    answerType: AnswerType;
    onLogIn(answer: GivenAnswer): void;
}

export function AnswerForm({ answerType, onLogIn }: AnswerFormProps) {
    if (answerType.type === 'estimation') return <EstimationForm type={answerType} onLogIn={onLogIn} />;
    return <TextForm onLogIn={onLogIn} />;
}

function TextForm({ onLogIn }: Pick<AnswerFormProps, 'onLogIn'>) {
    const t = useGameTexts();
    const [text, setText] = useState('');
    const isEmpty = !text.trim();
    return (
        <form
            className={styles.form}
            onSubmit={(event) => {
                event.preventDefault();
                if (!isEmpty) onLogIn({ text: text.trim() });
            }}
        >
            <TextField
                label={t('play.yourAnswer')}
                value={text}
                onChange={setText}
                maxLength={MAX_ANSWER_LENGTH}
                autoFocus
            />
            <Button type="submit" look="primary" size="large" disabled={isEmpty}>
                {t('play.logIn')}
            </Button>
        </form>
    );
}

function EstimationForm({ type, onLogIn }: { type: EstimationType; onLogIn: AnswerFormProps['onLogIn'] }) {
    const t = useGameTexts();
    const [value, setValue] = useState<number | null>(null);
    const [unit, setUnit] = useState(preselectedUnit(type.unitType));
    const options = useUnitOptions(unitsOf(type.unitType));
    return (
        <form
            className={styles.form}
            onSubmit={(event) => {
                event.preventDefault();
                if (value !== null) onLogIn({ value, ...(unit !== undefined && { unit }) });
            }}
        >
            <NumberField label={t('play.yourAnswer')} value={value} onChange={setValue} />
            {type.unitType === 'custom' && <span className={styles.customUnit}>{type.unit}</span>}
            {isMeasured(type.unitType) && unit !== undefined && (
                <Dropdown label={t('play.unit')} value={unit} options={options} onChange={setUnit} />
            )}
            <Button type="submit" look="primary" size="large" disabled={value === null}>
                {t('play.logIn')}
            </Button>
        </form>
    );
}
