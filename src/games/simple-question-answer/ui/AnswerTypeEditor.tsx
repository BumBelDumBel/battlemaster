import { Checkbox, Dropdown } from '@/presentation/widgets/Fields.tsx';
import { DEFAULT_ANSWER_TYPES } from '../logic/editing.ts';
import type { AnswerType, Game } from '../logic/schema.ts';
import { common } from './common.ts';
import styles from './Editor.module.css';
import { EstimationEditor } from './EstimationEditor.tsx';
import { OptionsEditor } from './OptionsEditor.tsx';
import { InheritableSettings } from './SettingsFields.tsx';
import { useGameTexts } from './texts.ts';

interface AnswerTypeEditorProps {
    /** Points and timer can be inherited from it. */
    game: Game;
    /** More than one if several rounds are edited together. */
    values: readonly AnswerType[];
    /** The change applies to every value. */
    onChange(change: (value: AnswerType) => AnswerType): void;
}

/** The answer type with all of its options. Used for rounds and for the defaults. */
export function AnswerTypeEditor({ game, values, onChange }: AnswerTypeEditorProps) {
    const t = useGameTexts();
    const types = Object.keys(DEFAULT_ANSWER_TYPES) as AnswerType['type'][];
    const { value: type, isMixed } = common(values, (value) => value.type);
    const buzzers = values.filter((value) => value.type === 'buzzer');
    const choices = values.filter((value) => value.type === 'multipleChoice');
    const estimations = values.filter((value) => value.type === 'estimation');
    const openAgain = common(buzzers, (value) => value.openAgain);
    const bannedAfterWrong = common(buzzers, (value) => value.bannedAfterWrong);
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
                </>
            )}
            {!isMixed && type === 'estimation' && (
                <EstimationEditor
                    values={estimations}
                    onChange={(change) =>
                        onChange((value) => (value.type === 'estimation' ? change(value) : value))
                    }
                />
            )}
            {!isMixed && type === 'multipleChoice' && (
                <OptionsEditor
                    values={choices}
                    onChange={(change) =>
                        onChange((value) => (value.type === 'multipleChoice' ? change(value) : value))
                    }
                />
            )}
            {!isMixed && <InheritableSettings game={game} values={values} onChange={onChange} />}
        </div>
    );
}
