import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { AddPictures, PasteItems } from '@/presentation/widgets/AddItems.tsx';
import { ChoiceField } from '@/presentation/widgets/Choices.tsx';
import { ItemsEditor } from '@/presentation/widgets/ItemsEditor.tsx';
import { ShuffleButton } from '@/presentation/widgets/ShuffleButton.tsx';
import { addRapidQuestions, toRapidQuestion } from '../logic/editing.ts';
import type { RapidQuestion } from '../logic/schema.ts';
import { useGameTexts } from './texts.ts';

interface QuestionsEditorProps {
    /** The name of the field for problems. */
    name: string;
    label: string;
    hint?: string;
    questions: readonly RapidQuestion[];
    max: number;
    media: MediaImporter;
    onChange(change: (questions: readonly RapidQuestion[]) => RapidQuestion[]): void;
}

/** Statements that are true or false, for a round or for the shared list. */
export function QuestionsEditor({
    name,
    label,
    hint,
    questions,
    max,
    media,
    onChange,
}: QuestionsEditorProps) {
    const t = useGameTexts();
    const isFull = questions.length >= max;
    const add = (added: RapidQuestion[]) => onChange((current) => addRapidQuestions(current, added, max));
    return (
        <ItemsEditor<RapidQuestion>
            name={name}
            label={label}
            {...(hint !== undefined && { hint })}
            items={questions}
            min={0}
            max={max}
            markOf={(index) => String(index + 1)}
            nameOf={(number) => t('rapid.question', { number })}
            addLabel={t('rapid.addQuestion')}
            placeholder={t('rapid.questionExample')}
            media={media}
            create={() => ({})}
            onChange={(changed) => onChange(() => changed)}
            fields={(question, change, questionName) => (
                <ChoiceField
                    label={t('rapid.answerOf', { name: questionName })}
                    hidesLabel
                    value={question.answer === undefined ? null : question.answer ? 'true' : 'false'}
                    options={[
                        { value: 'true', label: t('rapid.true'), color: 'var(--bm-color-correct)' },
                        { value: 'false', label: t('rapid.false'), color: 'var(--bm-color-wrong)' },
                    ]}
                    onChange={(answer) => change({ ...question, answer: answer === 'true' })}
                />
            )}
            actions={
                <>
                    <AddPictures
                        media={media}
                        disabled={isFull}
                        onAdd={(pictures) =>
                            add(pictures.map(({ image, title }) => ({ image, text: title })))
                        }
                    />
                    <PasteItems
                        icon="bolt"
                        label={t('rapid.pasteQuestions')}
                        hint={t('rapid.pasteHint')}
                        example={t('rapid.pasteExample')}
                        listLabel={t('rapid.questions')}
                        confirmLabel={t('rapid.addQuestions')}
                        disabled={isFull}
                        onAdd={(rows) => add(rows.map(toRapidQuestion))}
                    />
                    <ShuffleButton count={questions.length} onShuffle={(mix) => onChange(mix)} />
                </>
            }
        />
    );
}
