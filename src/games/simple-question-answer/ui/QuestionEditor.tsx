import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { useFileDrop } from '@/presentation/state/useFileDrop.ts';
import { useMediaImport, type ImportedFile } from '@/presentation/state/useMediaImport.ts';
import { Button, IconButton } from '@/presentation/widgets/Button.tsx';
import { TextArea } from '@/presentation/widgets/Fields.tsx';
import { ImportMessages } from '@/presentation/widgets/ImportMessages.tsx';
import { MediaField } from '@/presentation/widgets/MediaField.tsx';
import { createQuestion, mediaOf, textOf } from '../logic/editing.ts';
import type { MediaPart, QuestionPart } from '../logic/schema.ts';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';
import { useMediaParts } from './useMediaParts.ts';

interface QuestionEditorProps {
    question: readonly QuestionPart[];
    onChange(question: QuestionPart[]): void;
    media: MediaImporter;
}

const toPart = ({ kind, path }: ImportedFile): MediaPart => ({ type: kind, value: path });

/** One text, and any number of media files below. */
export function QuestionEditor({ question, onChange, media }: QuestionEditorProps) {
    const t = useGameTexts();
    const text = textOf(question);
    const { entries, add, change, move, remove } = useMediaParts(mediaOf(question), (parts) =>
        onChange(createQuestion(text, parts)),
    );
    const { results, isImporting, importFiles, choose } = useMediaImport(media, 'media', (files) =>
        add(files.map(toPart)),
    );
    const dropArea = useFileDrop((files) => {
        void importFiles(files);
        return true;
    });
    const changeText = (changed: string) => onChange(createQuestion(changed, mediaOf(question)));

    return (
        <section className={styles.question} aria-label={t('editor.question')} {...dropArea}>
            <TextArea
                name="question"
                label={t('editor.question')}
                value={text}
                onChange={changeText}
                onBlur={() => {
                    // Spaces alone are no text.
                    if (text !== '' && !text.trim()) changeText('');
                }}
            />
            {entries.map(({ key, part }, index) => (
                <div key={key} className={styles.part}>
                    <MediaField
                        kind={part.type}
                        accepts="media"
                        label={t(`editor.${part.type}`)}
                        path={part.value}
                        media={media}
                        onChange={(file) => change(index, toPart(file))}
                    />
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
                <Button icon="plus" disabled={isImporting} onClick={() => void choose(true)}>
                    {isImporting ? t('editor.importing') : t('editor.addMedia')}
                </Button>
                <span className={styles.addHint}>{t('editor.dropHint')}</span>
            </div>
            <ImportMessages results={results} accepts="media" />
        </section>
    );
}
