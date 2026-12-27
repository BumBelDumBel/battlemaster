import type { GameEditorProps, RoundEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { TextArea, TextField } from '@/presentation/widgets/Fields.tsx';
import { NumberField } from '@/presentation/widgets/NumberField.tsx';
import { changeAnswerType } from '../logic/editing.ts';
import type { Answering, Game, Round } from '../logic/schema.ts';
import { AnswerTypeEditor } from './AnswerTypeEditor.tsx';
import { common } from './common.ts';
import styles from './Editor.module.css';
import { QuestionEditor } from './QuestionEditor.tsx';
import { useGameTexts } from './texts.ts';

export function DefaultsEditor({ game, onChange }: GameEditorProps<Game>) {
    const t = useGameTexts();
    const { question, ...answering } = game.defaults;
    const change = (text: string | undefined, changed: Answering) => {
        const defaults = text ? { ...changed, question: text } : changed;
        onChange({ ...game, defaults });
    };
    return (
        <div className={styles.editor}>
            <TextArea
                label={t('editor.question')}
                value={question ?? ''}
                onChange={(text) => change(text, answering)}
            />
            <AnswerEditor
                values={[answering]}
                onChange={(changeAnswer) => change(question, changeAnswer(answering))}
            />
        </div>
    );
}

export function RoundEditor({ rounds, onChange, media }: RoundEditorProps<Round>) {
    return (
        <div className={styles.editor}>
            <QuestionEditor
                questions={rounds.map(({ question }) => question)}
                onChange={(change) => onChange((round) => ({ ...round, question: change(round.question) }))}
                media={media}
            />
            <AnswerEditor
                values={rounds}
                onChange={(change) =>
                    onChange(({ shortName, question, ...answering }) => ({
                        ...(shortName !== undefined && { shortName }),
                        question,
                        ...change(answering),
                    }))
                }
            />
        </div>
    );
}

/** Part of the title of the page. */
export function RoundNameEditor({ rounds, onChange }: Omit<RoundEditorProps<Round>, 'media'>) {
    const t = useGameTexts();
    const { value, isMixed } = common(rounds, ({ shortName }) => shortName ?? '');
    return (
        <TextField
            label={t('editor.shortName')}
            hidesLabel
            placeholder={t('editor.shortName')}
            title={t('editor.shortNameHint')}
            value={value}
            isMixed={isMixed}
            onChange={(text) =>
                onChange(({ shortName: _old, ...rest }) =>
                    text === '' ? rest : { ...rest, shortName: text },
                )
            }
        />
    );
}

interface AnswerEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly Answering[];
    /** The change applies to every value. */
    onChange(change: (value: Answering) => Answering): void;
}

/** Answer, hint and answer type. Optional fields are left out if they are empty. */
function AnswerEditor({ values, onChange }: AnswerEditorProps) {
    const t = useGameTexts();
    const answer = common(values, (value) => value.answer ?? '');
    const answerHint = common(values, (value) => value.answerHint ?? '');
    const isEstimation = common(values, ({ answerType }) => answerType.type === 'estimation');

    const changeAnswer = (changed: string | number | null) =>
        onChange(({ answer: _old, ...rest }) =>
            changed === null || changed === '' ? rest : { ...rest, answer: changed },
        );
    const changeHint = (text: string) =>
        onChange(({ answerHint: _old, ...rest }) => (text === '' ? rest : { ...rest, answerHint: text }));

    return (
        <>
            {isEstimation.value && !isEstimation.isMixed ? (
                <NumberField
                    name="answer"
                    label={t('editor.answer')}
                    value={typeof answer.value === 'number' ? answer.value : null}
                    isMixed={answer.isMixed}
                    onChange={changeAnswer}
                />
            ) : (
                <TextField
                    name="answer"
                    label={t('editor.answer')}
                    hint={isEstimation.isMixed ? t('editor.answerNeedsType') : undefined}
                    // Some need a number, and others a text.
                    disabled={isEstimation.isMixed}
                    value={String(answer.value)}
                    isMixed={answer.isMixed}
                    onChange={changeAnswer}
                />
            )}
            <TextArea
                label={t('editor.answerHint')}
                hint={t('editor.answerHintHint')}
                value={answerHint.value}
                isMixed={answerHint.isMixed}
                onChange={changeHint}
            />
            <hr className={styles.divider} />
            <AnswerTypeEditor
                values={values.map(({ answerType }) => answerType)}
                onChange={(change) => onChange((value) => changeAnswerType(value, change(value.answerType)))}
            />
        </>
    );
}
