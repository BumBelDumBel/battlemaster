import type { GameEditorProps, RoundEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { TextArea, TextField } from '@/presentation/widgets/Fields.tsx';
import { NumberField } from '@/presentation/widgets/NumberField.tsx';
import { changeAnswerType } from '../logic/editing.ts';
import type { Answering, Game, Round } from '../logic/schema.ts';
import { AnswerTypeEditor } from './AnswerTypeEditor.tsx';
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
            <AnswerEditor value={answering} onChange={(changed) => change(question, changed)} />
        </div>
    );
}

export function RoundEditor({ round, onChange, media }: RoundEditorProps<Round>) {
    const { shortName, question, ...answering } = round;
    const rest = { question, ...(shortName !== undefined && { shortName }) };
    return (
        <div className={styles.editor}>
            <QuestionEditor
                question={question}
                onChange={(changed) => onChange({ ...round, question: changed })}
                media={media}
            />
            <AnswerEditor value={answering} onChange={(changed) => onChange({ ...rest, ...changed })} />
        </div>
    );
}

/** Part of the title of the page. */
export function RoundNameEditor({ round, onChange }: Omit<RoundEditorProps<Round>, 'media'>) {
    const t = useGameTexts();
    const { shortName, ...rest } = round;
    return (
        <TextField
            label={t('editor.shortName')}
            hidesLabel
            placeholder={t('editor.shortName')}
            title={t('editor.shortNameHint')}
            value={shortName ?? ''}
            onChange={(text) => onChange(text === '' ? rest : { ...rest, shortName: text })}
        />
    );
}

interface AnswerEditorProps {
    value: Answering;
    onChange(value: Answering): void;
}

/** Answer, hint and answer type. Optional fields are left out if they are empty. */
function AnswerEditor({ value, onChange }: AnswerEditorProps) {
    const t = useGameTexts();
    const { answer, answerHint, answerType } = value;

    const changeAnswer = (changed: string | number | null) => {
        const { answer: _old, ...rest } = value;
        onChange(changed === null || changed === '' ? rest : { ...rest, answer: changed });
    };
    const changeHint = (text: string) => {
        const { answerHint: _old, ...rest } = value;
        onChange(text === '' ? rest : { ...rest, answerHint: text });
    };

    return (
        <>
            {answerType.type === 'estimation' ? (
                <NumberField
                    name="answer"
                    label={t('editor.answer')}
                    value={typeof answer === 'number' ? answer : null}
                    onChange={changeAnswer}
                />
            ) : (
                <TextField
                    name="answer"
                    label={t('editor.answer')}
                    value={String(answer ?? '')}
                    onChange={changeAnswer}
                />
            )}
            <TextArea
                label={t('editor.answerHint')}
                hint={t('editor.answerHintHint')}
                value={answerHint ?? ''}
                onChange={changeHint}
            />
            <hr className={styles.divider} />
            <AnswerTypeEditor
                value={answerType}
                onChange={(type) => onChange(changeAnswerType(value, type))}
            />
        </>
    );
}
