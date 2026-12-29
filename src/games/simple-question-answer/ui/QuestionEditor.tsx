import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { useFileDrop } from '@/presentation/state/useFileDrop.ts';
import { useMediaImport, type ImportedFile } from '@/presentation/state/useMediaImport.ts';
import { Button, IconButton } from '@/presentation/widgets/Button.tsx';
import { Card } from '@/presentation/widgets/Card.tsx';
import { TextArea } from '@/presentation/widgets/Fields.tsx';
import { ImportMessages } from '@/presentation/widgets/ImportMessages.tsx';
import { MediaField } from '@/presentation/widgets/MediaField.tsx';
import { createQuestion, mediaOf, textOf } from '../logic/editing.ts';
import type { Game, MediaPart, QuestionPart } from '../logic/schema.ts';
import { common } from './common.ts';
import styles from './Editor.module.css';
import { MediaSettings } from './PlaybackFields.tsx';
import { useGameTexts } from './texts.ts';
import { useMediaParts } from './useMediaParts.ts';

interface QuestionEditorProps {
    game: Game;
    /** Whether anyone can buzz in one of the rounds. */
    canBuzz: boolean;
    /** More than one if several rounds are edited together. */
    questions: readonly (readonly QuestionPart[])[];
    /** The change applies to every question. */
    onChange(change: (question: readonly QuestionPart[]) => QuestionPart[]): void;
    media: MediaImporter;
}

const toPart = ({ kind, path }: ImportedFile): MediaPart => ({ type: kind, value: path });

/** Another file of the same kind keeps the settings. */
const replaceFile = (part: MediaPart, file: ImportedFile): MediaPart =>
    file.kind === part.type ? { ...part, value: file.path } : toPart(file);

/** One text, and any number of media files below. */
export function QuestionEditor({ game, canBuzz, questions, onChange, media }: QuestionEditorProps) {
    const t = useGameTexts();
    const { value: text, isMixed: hasMixedTexts } = common(questions, textOf);
    const { value: parts, isMixed: hasMixedMedia } = common(questions, mediaOf);
    const { entries, add, change, move, remove } = useMediaParts(parts, (changed) =>
        onChange((question) => createQuestion(textOf(question), changed)),
    );
    const addToEach = (added: readonly MediaPart[]) =>
        onChange((question) => createQuestion(textOf(question), [...mediaOf(question), ...added]));
    const { results, isImporting, importFiles, choose } = useMediaImport(media, 'media', (files) =>
        (hasMixedMedia ? addToEach : add)(files.map(toPart)),
    );
    const dropArea = useFileDrop((files) => {
        void importFiles(files);
        return true;
    });
    const changeText = (changed: string) =>
        onChange((question) => createQuestion(changed, mediaOf(question)));

    return (
        <section className={styles.question} aria-label={t('editor.question')} {...dropArea}>
            <Card icon="question" title={t('editor.question')}>
                <TextArea
                    name="question"
                    label={t('editor.question')}
                    hidesLabel
                    placeholder={t('editor.questionExample')}
                    value={text}
                    isMixed={hasMixedTexts}
                    onChange={changeText}
                    onBlur={() => {
                        // Spaces alone are no text.
                        if (!hasMixedTexts && text !== '' && !text.trim()) changeText('');
                    }}
                />
                {hasMixedMedia && (
                    <div className={styles.mixed}>
                        <strong>{t('editor.differentMedia')}</strong>
                        <span className={styles.addHint}>{t('editor.differentMediaHint')}</span>
                    </div>
                )}
                {!hasMixedMedia &&
                    entries.map(({ key, part }, index) => (
                        <div key={key} className={styles.part}>
                            <MediaField
                                kind={part.type}
                                accepts="media"
                                label={t(`editor.${part.type}`)}
                                path={part.value}
                                media={media}
                                onChange={(file) => change(index, replaceFile(part, file))}
                                menuEntries={[
                                    {
                                        icon: 'up',
                                        label: t('editor.moveUp'),
                                        disabled: index === 0,
                                        onSelect: () => move(index, index - 1),
                                    },
                                    {
                                        icon: 'down',
                                        label: t('editor.moveDown'),
                                        disabled: index === entries.length - 1,
                                        onSelect: () => move(index, index + 1),
                                    },
                                    {
                                        icon: 'delete',
                                        label: t('editor.remove'),
                                        onSelect: () => remove(index),
                                    },
                                ]}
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
                                <IconButton
                                    icon="delete"
                                    label={t('editor.remove')}
                                    onClick={() => remove(index)}
                                />
                            </div>
                            <MediaSettings
                                game={game}
                                part={part}
                                canBuzz={canBuzz}
                                assets={media}
                                onChange={(changed) => change(index, changed)}
                            />
                        </div>
                    ))}
                <div className={styles.add}>
                    <Button icon="plus" disabled={isImporting} onClick={() => void choose(true)}>
                        {isImporting ? t('editor.importing') : t('editor.addMedia')}
                    </Button>
                    <span className={styles.addHint}>{t('editor.dropHint')}</span>
                </div>
                <ImportMessages results={results} accepts="media" />
            </Card>
        </section>
    );
}
