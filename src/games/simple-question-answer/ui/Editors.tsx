import type { GameEditorProps, RoundEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { Button, IconButton } from '@/presentation/widgets/Button.tsx';
import { TextArea, TextField } from '@/presentation/widgets/Fields.tsx';
import { MediaField } from '@/presentation/widgets/MediaField.tsx';
import { NumberField } from '@/presentation/widgets/NumberField.tsx';
import { ProblemArea } from '@/presentation/widgets/ProblemArea.tsx';
import { changeAnswerType } from '../logic/editing.ts';
import type { Game, QuestionPart, Round } from '../logic/schema.ts';
import { AnswerTypeEditor } from './AnswerTypeEditor.tsx';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';
import { useQuestionParts } from './useQuestionParts.ts';

export function DefaultsEditor({ game, onChange }: GameEditorProps<Game>) {
    return (
        <AnswerTypeEditor
            value={game.defaults.answerType}
            onChange={(answerType) => onChange({ ...game, defaults: { answerType } })}
        />
    );
}

export function RoundEditor({ round, onChange, media }: RoundEditorProps<Round>) {
    const t = useGameTexts();
    const { answer, answerType } = round;

    /** Leaves out optional fields that are empty. */
    const changeText = (field: 'shortName' | 'answerHint' | 'answer', text: string) => {
        const { [field]: _old, ...rest } = round;
        onChange(text === '' ? rest : { ...rest, [field]: text });
    };
    const changeNumber = (number: number | null) => {
        const { answer: _old, ...rest } = round;
        onChange(number === null ? rest : { ...rest, answer: number });
    };

    return (
        <div className={styles.editor}>
            <TextField
                label={t('editor.shortName')}
                hint={t('editor.shortNameHint')}
                value={round.shortName ?? ''}
                onChange={(text) => changeText('shortName', text)}
            />
            <QuestionEditor
                question={round.question}
                onChange={(question) => onChange({ ...round, question })}
                media={media}
            />
            <AnswerTypeEditor
                value={answerType}
                onChange={(type) => onChange(changeAnswerType(round, type))}
            />
            {answerType.type === 'estimation' ? (
                <NumberField
                    name="answer"
                    label={t('editor.answer')}
                    value={typeof answer === 'number' ? answer : null}
                    onChange={changeNumber}
                />
            ) : (
                <TextField
                    name="answer"
                    label={t('editor.answer')}
                    value={String(answer ?? '')}
                    onChange={(text) => changeText('answer', text)}
                />
            )}
            <TextArea
                label={t('editor.answerHint')}
                hint={t('editor.answerHintHint')}
                value={round.answerHint ?? ''}
                onChange={(text) => changeText('answerHint', text)}
            />
        </div>
    );
}

interface QuestionEditorProps {
    question: readonly QuestionPart[];
    onChange(question: QuestionPart[]): void;
    media: RoundEditorProps<Round>['media'];
}

const PART_TYPES = [
    { type: 'text', icon: 'text', add: 'editor.addText' },
    { type: 'image', icon: 'image', add: 'editor.addImage' },
    { type: 'video', icon: 'video', add: 'editor.addVideo' },
    { type: 'audio', icon: 'audio', add: 'editor.addAudio' },
] as const;

function QuestionEditor({ question, onChange, media }: QuestionEditorProps) {
    const t = useGameTexts();
    const { entries, add, change, move, remove } = useQuestionParts(question, onChange);
    return (
        <ProblemArea name="question" className={styles.parts}>
            <h3 className={styles.legend}>{t('editor.question')}</h3>
            {entries.map(({ key, type, value }, index) => (
                <div key={key} className={styles.part}>
                    {type === 'text' ? (
                        <TextArea
                            // Only the empty texts are marked.
                            name={value?.trim() ? undefined : 'text'}
                            label={t('editor.text')}
                            value={value ?? ''}
                            onChange={(text) => change(index, text)}
                        />
                    ) : (
                        <MediaField
                            kind={type}
                            label={t(`editor.${type}`)}
                            path={value ?? undefined}
                            media={media}
                            onChange={(path) => change(index, path)}
                        />
                    )}
                    <div className={styles.partActions}>
                        <IconButton
                            icon="up"
                            label={t('editor.moveUp')}
                            disabled={index === 0}
                            onClick={() => move(index, index - 1)}
                        />
                        <IconButton
                            icon="down"
                            label={t('editor.moveDown')}
                            disabled={index === entries.length - 1}
                            onClick={() => move(index, index + 1)}
                        />
                        <IconButton icon="delete" label={t('editor.remove')} onClick={() => remove(index)} />
                    </div>
                </div>
            ))}
            <div className={styles.add}>
                <span>{t('editor.add')}</span>
                {PART_TYPES.map(({ type, icon, add: label }) => (
                    <Button key={type} icon={icon} onClick={() => add(type)}>
                        {t(label)}
                    </Button>
                ))}
            </div>
        </ProblemArea>
    );
}
