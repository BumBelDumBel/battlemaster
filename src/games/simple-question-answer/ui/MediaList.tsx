import type { ReactNode } from 'react';
import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { useFileDrop } from '@/presentation/state/useFileDrop.ts';
import { useMediaImport, type ImportedFile } from '@/presentation/state/useMediaImport.ts';
import { Button, IconButton } from '@/presentation/widgets/Button.tsx';
import { ImportMessages } from '@/presentation/widgets/ImportMessages.tsx';
import { MediaField } from '@/presentation/widgets/MediaField.tsx';
import { common } from '@/presentation/widgets/commonValue.ts';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';
import { useMediaParts } from './useMediaParts.ts';

interface Part {
    type: 'image' | 'video' | 'audio';
    value: string;
}

interface MediaListProps<P extends Part> {
    label: string;
    addLabel: string;
    removeLabel: string;
    /** More than one if several rounds are edited together. */
    lists: readonly (readonly P[])[];
    /** The change applies to every list. */
    onChange(change: (parts: readonly P[]) => P[]): void;
    media: MediaImporter;
    toPart(file: ImportedFile): P;
    /** Shown below each file. */
    settings(part: P, onChange: (part: P) => void): ReactNode;
    /** Files can be dropped everywhere in there. */
    children(list: ReactNode): ReactNode;
}

/** Any number of media files, which can be added, replaced, reordered and removed. */
export function MediaList<P extends Part>({
    label,
    addLabel,
    removeLabel,
    lists,
    onChange,
    media,
    toPart,
    settings,
    children,
}: MediaListProps<P>) {
    const t = useGameTexts();
    const { value: parts, isMixed } = common(lists, (list) => list);
    const { entries, add, change, move, remove } = useMediaParts(parts, (changed) => onChange(() => changed));
    const { results, isImporting, importFiles, choose } = useMediaImport(media, 'media', (files) => {
        const added = files.map(toPart);
        if (isMixed) onChange((list) => [...list, ...added]);
        else add(added);
    });
    const dropArea = useFileDrop((files) => {
        void importFiles(files);
        return true;
    });
    /** Another file of the same kind keeps the settings. */
    const replace = (part: P, file: ImportedFile): P =>
        file.kind === part.type ? { ...part, value: file.path } : toPart(file);

    return (
        <section className={styles.question} aria-label={label} {...dropArea}>
            {children(
                <>
                    {isMixed && (
                        <div className={styles.mixed}>
                            <strong>{t('editor.differentMedia')}</strong>
                            <span className={styles.addHint}>{t('editor.differentMediaHint')}</span>
                        </div>
                    )}
                    {!isMixed &&
                        entries.map(({ key, part }, index) => (
                            <div key={key} className={styles.part}>
                                <MediaField
                                    kind={part.type}
                                    accepts="media"
                                    label={t(`editor.${part.type}`)}
                                    path={part.value}
                                    media={media}
                                    onChange={(file) => change(index, replace(part, file))}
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
                                            label: removeLabel,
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
                                        label={removeLabel}
                                        onClick={() => remove(index)}
                                    />
                                </div>
                                {settings(part, (changed) => change(index, changed))}
                            </div>
                        ))}
                    <div className={styles.add}>
                        <Button icon="plus" disabled={isImporting} onClick={() => void choose(true)}>
                            {isImporting ? t('editor.importing') : addLabel}
                        </Button>
                        <span className={styles.addHint}>{t('editor.dropHint')}</span>
                    </div>
                    <ImportMessages results={results} accepts="media" />
                </>,
            )}
        </section>
    );
}
