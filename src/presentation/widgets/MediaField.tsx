import { useEffect, useRef } from 'react';
import { assetField } from '@/application/battle/findProblems.ts';
import type { AcceptedMedia, MediaKind } from '@/domain/media/mediaFormats.ts';
import type { MediaImporter } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { useAssetUrl } from '../state/useAssetUrl.ts';
import { useFieldProblem } from '../state/fieldProblems.ts';
import { useFileDrop } from '../state/useFileDrop.ts';
import { useMediaImport, type ImportedFile } from '../state/useMediaImport.ts';
import { applyVolume, useVolume } from '../state/volume.ts';
import { Button } from './Button.tsx';
import { ContextMenu, useMenuAnchor, type MenuEntry } from './ContextMenu.tsx';
import { ImportMessages } from './ImportMessages.tsx';
import styles from './MediaField.module.css';
import { ProblemMessages } from './ProblemArea.tsx';
import { AssetError } from './Question.tsx';

interface MediaFieldProps {
    /** The kind of the current file. */
    kind: MediaKind;
    /** What the file can be replaced with. */
    accepts: AcceptedMedia;
    label: string;
    path: string | undefined;
    media: MediaImporter;
    onChange(file: ImportedFile): void;
    onRemove?: (() => void) | undefined;
    /** Additions for a right click. */
    menuEntries?: readonly MenuEntry[];
}

/** Chooses a media file in the Creator and shows a preview. */
export function MediaField({
    kind,
    accepts,
    label,
    path,
    media,
    onChange,
    onRemove,
    menuEntries = [],
}: MediaFieldProps) {
    const t = useTexts();
    const { problem, attributes } = useFieldProblem(path === undefined ? undefined : assetField(path));
    const { results, isImporting, importFiles, choose } = useMediaImport(media, accepts, ([file]) => {
        if (file) onChange(file);
    });
    const { anchor, openAt, close } = useMenuAnchor();
    const dropArea = useFileDrop((files) => {
        // Only one file can replace another one. The surrounding editor might have a use for several.
        if (files.length !== 1) return false;
        void importFiles(files);
        return true;
    });

    return (
        <div
            className={`${styles.box} bm-media-field`}
            role="group"
            aria-label={label}
            {...attributes}
            {...dropArea}
            onContextMenu={openAt}
        >
            {anchor && (
                <ContextMenu
                    key={anchor.id}
                    anchor={anchor}
                    onClose={close}
                    title={path ?? label}
                    entries={[
                        {
                            icon: 'file',
                            label: path === undefined ? t('media.choose') : t('media.replace'),
                            disabled: isImporting,
                            onSelect: () => void choose(false),
                        },
                        ...menuEntries,
                        ...(onRemove && path !== undefined
                            ? [{ icon: 'delete', label: t('common.remove'), onSelect: onRemove } as const]
                            : []),
                    ]}
                />
            )}
            <span className={styles.label}>{label}</span>
            <div className={styles.preview}>
                {path === undefined ? (
                    t('media.none')
                ) : problem ? (
                    <ProblemMessages problem={problem} />
                ) : (
                    <Preview kind={kind} path={path} media={media} />
                )}
            </div>
            <div className={styles.actions}>
                <Button icon="file" disabled={isImporting} onClick={() => void choose(false)}>
                    {isImporting
                        ? t('common.loading')
                        : path === undefined
                          ? t('media.choose')
                          : t('media.replace')}
                </Button>
                {onRemove && path !== undefined && (
                    <Button icon="delete" onClick={onRemove}>
                        {t('common.remove')}
                    </Button>
                )}
                <span className={styles.fileName}>{path}</span>
            </div>
            <ImportMessages results={results} accepts={accepts} />
        </div>
    );
}

function Preview({ kind, path, media }: { kind: MediaKind; path: string; media: MediaImporter }) {
    const t = useTexts();
    const asset = useAssetUrl(media, path);
    const element = useRef<HTMLVideoElement & HTMLAudioElement>(null);
    const volume = useVolume((state) => state.volume);
    const url = asset.status === 'loaded' ? asset.url : undefined;

    useEffect(() => {
        if (element.current) applyVolume(element.current, volume);
    }, [url, volume]);

    if (asset.status === 'failed') return <AssetError path={path} />;
    if (!url) return null;
    if (kind === 'image') return <img src={url} alt={t('media.image')} />;
    return kind === 'video' ? (
        <video ref={element} src={url} controls />
    ) : (
        <audio ref={element} src={url} controls />
    );
}
