import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { assetField } from '@/application/battle/findProblems.ts';
import type { ImportOutcome } from '@/application/editing/BattleEditor.ts';
import { extensionsOf, type MediaKind } from '@/domain/media/mediaFormats.ts';
import type { MediaImporter } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { useAssetUrl } from '../state/useAssetUrl.ts';
import { useFieldProblem } from '../state/fieldProblems.ts';
import { applyVolume, useVolume } from '../state/volume.ts';
import { Button } from './Button.tsx';
import styles from './MediaField.module.css';
import { Notice } from './Notice.tsx';
import { ProblemMessages } from './ProblemArea.tsx';
import { AssetError } from './Question.tsx';

interface MediaFieldProps {
    kind: MediaKind;
    label: string;
    path: string | undefined;
    media: MediaImporter;
    onChange(path: string): void;
    onRemove?: (() => void) | undefined;
}

/** Chooses a media file in the Creator and shows a preview. */
export function MediaField({ kind, label, path, media, onChange, onRemove }: MediaFieldProps) {
    const t = useTexts();
    const { problem, attributes } = useFieldProblem(path === undefined ? undefined : assetField(path));
    const [outcome, setOutcome] = useState<ImportOutcome | null>(null);

    // Importing takes a while. Until then, the user might have changed something else, or removed this field.
    const latestOnChange = useRef<typeof onChange | null>(null);
    useLayoutEffect(() => {
        latestOnChange.current = onChange;
        return () => {
            latestOnChange.current = null;
        };
    }, [onChange]);

    const choose = async () => {
        const result = await media.importFile(kind);
        if (result.type === 'cancelled') return;
        setOutcome(result);
        if (result.type === 'imported') latestOnChange.current?.(result.path);
    };

    return (
        <div className={`${styles.box} bm-media-field`} role="group" aria-label={label} {...attributes}>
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
                <Button icon="file" onClick={() => void choose()}>
                    {path === undefined ? t('media.choose') : t('media.replace')}
                </Button>
                {onRemove && path !== undefined && (
                    <Button icon="delete" onClick={onRemove}>
                        {t('common.remove')}
                    </Button>
                )}
                <span className={styles.fileName}>{path}</span>
            </div>
            {outcome?.type === 'unsupportedFormat' && (
                <Notice tone="error">
                    {t('media.unsupportedFormat', { formats: extensionsOf(kind).join(', ') })}
                </Notice>
            )}
            {outcome?.type === 'notPlayable' && <Notice tone="error">{t('media.notPlayable')}</Notice>}
            {outcome?.type === 'imported' && outcome.isLarge && (
                <Notice tone="warning">{t('media.large')}</Notice>
            )}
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
