import { Button, IconButton } from '@/presentation/widgets/Button.tsx';
import { FieldRow } from '@/presentation/widgets/Card.tsx';
import { ChoiceField, ToggleChip } from '@/presentation/widgets/Choices.tsx';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import { IntegerField } from '@/presentation/widgets/NumberField.tsx';
import { ProblemArea } from '@/presentation/widgets/ProblemArea.tsx';
import { MAX_OPTIONS, MIN_OPTIONS, MIN_PICKS, type MultipleChoiceType } from '../logic/schema.ts';
import { common } from './common.ts';
import styles from './Editor.module.css';
import { optionLetter } from './formatAnswer.ts';
import { useGameTexts } from './texts.ts';

const PICKS = ['one', 'exactly', 'any'] as const satisfies readonly MultipleChoiceType['pick'][];

type Options = MultipleChoiceType['options'];

interface OptionsEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly MultipleChoiceType[];
    onChange(change: (value: MultipleChoiceType) => MultipleChoiceType): void;
}

/** The answers of a multiple choice question, and how many of them players choose. */
export function OptionsEditor({ values, onChange }: OptionsEditorProps) {
    const t = useGameTexts();
    const options = common(values, (value) => value.options);
    const pick = common(values, (value) => value.pick);
    const pickCount = common(values, (value) => value.pickCount ?? MIN_PICKS);
    const count = options.value.length;
    const changeOptions = (changed: Options) =>
        onChange(({ pickCount: oldCount, ...value }) => ({
            ...value,
            options: changed,
            ...(oldCount !== undefined && { pickCount: Math.min(oldCount, changed.length) }),
        }));
    const changeOption = (index: number, changes: Partial<Options[number]>) =>
        changeOptions(options.value.map((option, i) => (i === index ? { ...option, ...changes } : option)));
    const moveUp = (index: number) => {
        const moved = options.value[index];
        if (moved) changeOptions(options.value.toSpliced(index, 1).toSpliced(index - 1, 0, moved));
    };

    return (
        <>
            {options.isMixed ? (
                <div className={styles.mixed}>
                    <strong>{t('editor.differentMedia')}</strong>
                    <p>{t('options.different')}</p>
                </div>
            ) : (
                <ProblemArea name="options">
                    <ol className={styles.optionList} aria-label={t('options.title')}>
                        {options.value.map(({ text, correct }, index) => {
                            const letter = optionLetter(index);
                            return (
                                <li key={index} className={styles.option} data-correct={correct || undefined}>
                                    <span className={styles.letter}>{letter}</span>
                                    <TextField
                                        label={t('options.text', { letter })}
                                        hidesLabel
                                        value={text}
                                        onChange={(changed) => changeOption(index, { text: changed })}
                                    />
                                    <ToggleChip
                                        icon="check"
                                        label={t('options.correct')}
                                        checked={correct}
                                        onChange={(checked) => changeOption(index, { correct: checked })}
                                    />
                                    <span className={styles.optionActions}>
                                        <IconButton
                                            icon="up"
                                            label={t('options.moveUp', { letter })}
                                            disabled={index === 0}
                                            onClick={() => moveUp(index)}
                                        />
                                        <IconButton
                                            icon="down"
                                            label={t('options.moveDown', { letter })}
                                            disabled={index === count - 1}
                                            onClick={() => moveUp(index + 1)}
                                        />
                                        <IconButton
                                            icon="delete"
                                            label={t('options.remove', { letter })}
                                            disabled={count <= MIN_OPTIONS}
                                            onClick={() => changeOptions(options.value.toSpliced(index, 1))}
                                        />
                                    </span>
                                </li>
                            );
                        })}
                    </ol>
                    <div className={styles.add}>
                        <Button
                            icon="plus"
                            disabled={count >= MAX_OPTIONS}
                            onClick={() => changeOptions([...options.value, { text: '', correct: false }])}
                        >
                            {t('options.add')}
                        </Button>
                    </div>
                </ProblemArea>
            )}
            <FieldRow>
                <ChoiceField
                    label={t('options.pick')}
                    hint={t(`options.pickHints.${pick.value}`)}
                    value={pick.value}
                    isMixed={pick.isMixed}
                    options={PICKS.map((value) => ({ value, label: t(`options.picks.${value}`) }))}
                    onChange={(chosen) => onChange((value) => ({ ...value, pick: chosen }))}
                />
                {!pick.isMixed && pick.value === 'exactly' && (
                    <IntegerField
                        label={t('options.pickCount')}
                        value={pickCount.value}
                        isMixed={pickCount.isMixed}
                        min={MIN_PICKS}
                        max={Math.min(...values.map((value) => value.options.length))}
                        onChange={(changed) => onChange((value) => ({ ...value, pickCount: changed }))}
                    />
                )}
            </FieldRow>
        </>
    );
}
