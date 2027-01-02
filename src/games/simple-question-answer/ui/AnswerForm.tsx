import { useState, type ReactNode } from 'react';
import { isMeasured, preselectedUnit, unitSymbol } from '@/domain/numbers/units.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { ColorField } from '@/presentation/widgets/ColorField.tsx';
import { DateField, Dropdown, FixedField, TextField } from '@/presentation/widgets/Fields.tsx';
import { NumberField } from '@/presentation/widgets/NumberField.tsx';
import { MAX_ANSWER_LENGTH, type GivenAnswer } from '../logic/round.ts';
import { allowedUnitsOf, isValidAnswer, pickLimits } from '../logic/judging.ts';
import {
    answerKindOf,
    isYear,
    maxDecimalsOf,
    type AnswerType,
    type EstimationType,
    type MultipleChoiceType,
} from '../logic/schema.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';
import { useAnswerDraft } from './useAnswerDraft.ts';
import { useUnitOptions } from '@/presentation/widgets/useUnitOptions.ts';

interface AnswerFormProps {
    answerType: AnswerType;
    /** The chosen options of a multiple choice question. */
    choices: readonly number[];
    /** What the host knows about the text in the field. */
    draft: GivenAnswer | null;
    onDraft(answer: GivenAnswer | null): void;
    onLogIn(answer: GivenAnswer): void;
}

export function AnswerForm({ answerType, choices, ...rest }: AnswerFormProps) {
    if (answerType.type === 'multipleChoice') {
        return <ChoiceForm type={answerType} choices={choices} {...rest} />;
    }
    switch (answerKindOf(answerType)) {
        case 'number':
            return answerType.type === 'estimation' && <EstimationForm type={answerType} {...rest} />;
        case 'date':
            return <DateForm {...rest} />;
        case 'color':
            return <ColorForm {...rest} />;
        // The pin is placed on the map or picture.
        case 'map':
        case 'spot':
            return null;
        case 'yesNo':
            return <YesNoForm {...rest} />;
        default:
            return <TextForm {...rest} />;
    }
}

type FormProps = Omit<AnswerFormProps, 'answerType' | 'choices'>;

/** For everything that is chosen and not typed. It is sent as a text. */
function useChosenText({ draft, onDraft }: FormProps) {
    const [text, setText] = useState(draft && 'text' in draft ? draft.text : null);
    const answer = text === null ? null : { text };
    useAnswerDraft(answer, draft, onDraft);
    return { text, setText, answer };
}

function DateForm(props: FormProps) {
    const t = useGameTexts();
    const { text, setText, answer } = useChosenText(props);
    return (
        <Form answer={answer} onLogIn={props.onLogIn}>
            <DateField label={t('play.yourAnswer')} value={text} onChange={setText} autoFocus />
        </Form>
    );
}

function ColorForm(props: FormProps) {
    const t = useGameTexts();
    const { text, setText, answer } = useChosenText(props);
    return (
        <Form answer={answer} onLogIn={props.onLogIn}>
            <ColorField label={t('play.yourAnswer')} value={text} onChange={setText} />
        </Form>
    );
}

function YesNoForm(props: FormProps) {
    const t = useGameTexts();
    const { text, setText, answer } = useChosenText(props);
    return (
        <Form answer={answer} onLogIn={props.onLogIn}>
            <div className={`${styles.yesNo} bm-yes-no`} role="group" aria-label={t('play.yourAnswer')}>
                {(['yes', 'no'] as const).map((value) => (
                    <Button
                        key={value}
                        size="large"
                        icon={value === 'yes' ? 'check' : 'close'}
                        look={text !== value ? 'normal' : value === 'yes' ? 'correct' : 'wrong'}
                        aria-pressed={text === value}
                        onClick={() => setText(value)}
                    >
                        {t(`answers.${value}`)}
                    </Button>
                ))}
            </div>
        </Form>
    );
}

interface ChoiceFormProps extends FormProps {
    type: MultipleChoiceType;
    choices: readonly number[];
}

function ChoiceForm({ type, choices, draft, onDraft, onLogIn }: ChoiceFormProps) {
    const t = useGameTexts();
    const given = { choices: [...choices] };
    // The host only knows complete answers.
    const answer = isValidAnswer({ answerType: type }, given) ? given : null;
    useAnswerDraft(answer, draft, onDraft);
    const hint = {
        one: () => t('play.chooseOne'),
        exactly: () => t('play.chooseExactly', { count: pickLimits(type)[0], chosen: choices.length }),
        any: () => t('play.chooseAny'),
    }[type.pick];
    return (
        <Form answer={answer} onLogIn={onLogIn}>
            <p className={styles.hint}>{hint()}</p>
        </Form>
    );
}

function TextForm({ draft, onDraft, onLogIn }: FormProps) {
    const t = useGameTexts();
    const [text, setText] = useState(draft && 'text' in draft ? draft.text : '');
    const answer = text.trim() ? { text: text.trim() } : null;
    useAnswerDraft(answer, draft, onDraft);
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
    const units = allowedUnitsOf(type);
    const preselected = preselectedUnit(type.unitType);
    const [unit, setUnit] = useState(
        known?.unit ?? (preselected && units.includes(preselected) ? preselected : units[0]),
    );
    const options = useUnitOptions(units);
    const hasChoice = units.length > 1;
    const hasUnit = type.unitType !== 'number' && !isYear(type);
    // The only possible unit, or the label of a custom one.
    const fixedUnit =
        type.unitType === 'custom' ? type.unit : hasChoice ? undefined : unitSymbol(type.unitType, unit);
    const answer = value === null ? null : { value, ...(unit !== undefined && { unit }) };
    useAnswerDraft(answer, draft, onDraft);
    return (
        <Form answer={answer} onLogIn={onLogIn}>
            <div
                className={styles.estimation}
                data-unit={!hasUnit ? undefined : hasChoice ? 'choice' : 'fixed'}
            >
                <NumberField
                    label={t('play.yourAnswer')}
                    value={value}
                    maxDecimals={maxDecimalsOf(type)}
                    isGrouped={!isYear(type)}
                    onChange={setValue}
                />
                {hasUnit && !hasChoice && <FixedField label={t('play.unit')} text={fixedUnit ?? ''} />}
                {isMeasured(type.unitType) && hasChoice && unit !== undefined && (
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

/** With the button for logging in. */
export function Form({ answer, onLogIn, children }: FormFrameProps) {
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
