import { useEffect, useEffectEvent, useState } from 'react';
import { CLIP_AT_START, clipPosition, type Clip, type ClipCommand } from '@/domain/media/clips.ts';
import { effectsLength, type Effect } from '@/domain/media/effects.ts';
import type { AssetSource } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { useAssetUrl } from '../state/useAssetUrl.ts';
import { IconButton } from './Button.tsx';
import { ClipButtons, ClipProgress, useClipEntries } from './ClipControls.tsx';
import { ContextMenu, useMenuAnchor, type MenuEntry } from './ContextMenu.tsx';
import { sizeOf } from './ImageEffects/EffectRenderer.ts';
import { EffectCanvas } from './ImageEffects/EffectCanvas.tsx';
import effectStyles from './ImageEffects/ImageEffects.module.css';
import { useEffectSource } from './ImageEffects/useEffectSource.ts';
import { MediaFrame } from './MediaFrame.tsx';
import { AssetError, HiddenNote, useCoverEntry } from './Question.tsx';
import styles from './Question.module.css';

/** Often enough for the display of the time. */
const TIME_INTERVAL_MS = 100;

interface AnimatedImageProps {
    assets: AssetSource;
    path: string;
    effects: readonly Effect[];
    /** For everything random. */
    seed: number;
    clip: Clip | undefined;
    /** Current time of the host in milliseconds. */
    hostNow(): number;
    /** See `MediaFrame`. */
    phase: string;
    /** There is nothing to hide anymore. */
    isSolved: boolean;
    /** Players must not see it. */
    isCovered: boolean;
    /** Only for the host. */
    onCommand?: ((command: ClipCommand) => void) | undefined;
    /** Lets the rest run out quickly. Only as long as the host may do this. */
    onForward?: (() => void) | undefined;
    onCover?: ((covered: boolean) => void) | undefined;
}

/** An image with effects that decrease for everyone at the same time, controlled by the host. */
export function AnimatedImage({
    assets,
    path,
    effects,
    seed,
    clip = CLIP_AT_START,
    hostNow,
    phase,
    isSolved,
    isCovered,
    onCommand,
    onForward,
    onCover,
}: AnimatedImageProps) {
    const t = useTexts();
    const asset = useAssetUrl(assets, path);
    const url = asset.status === 'loaded' ? asset.url : undefined;
    const source = useEffectSource(url, path);
    const size = source && sizeOf(source);
    const [hasFailed, setHasFailed] = useState(false);
    const duration = effectsLength(effects);
    const position = () => Math.min(clipPosition(clip, hostNow()), duration);
    const [playedTime, setPlayedTime] = useState(0);
    const time = clip.playing ? playedTime : Math.min(clip.position, duration);
    const updateTime = useEffectEvent(() => setPlayedTime(position()));
    useEffect(() => {
        if (!clip.playing) return;
        const timer = setInterval(() => updateTime(), TIME_INTERVAL_MS);
        return () => clearInterval(timer);
    }, [clip.playing, clip.position, clip.since]);

    const isOver = clip.ended === true;
    const { anchor, openAt, close } = useMenuAnchor();
    const clipEntries = useClipEntries(clip.playing, onCommand);
    const coverEntry = useCoverEntry(isCovered, onCover);
    if (asset.status === 'failed') return <AssetError path={path} />;

    const isHost = onCommand !== undefined;
    const isHidden = isCovered && !isHost;
    const entries: MenuEntry[] = [
        ...clipEntries,
        ...(onForward
            ? [
                  {
                      icon: 'forward',
                      label: t('media.forward'),
                      disabled: isOver,
                      onSelect: onForward,
                  } as const,
              ]
            : []),
        ...coverEntry,
    ];
    // Without effects, players would have an advantage.
    const showsOriginal = isOver || (hasFailed && (isHost || isSolved));
    return (
        <MediaFrame
            kind="animation"
            ratio={size ? size.width / size.height : null}
            phase={phase}
            className="bm-question-image"
            isPlaying={clip.playing}
            overlay={isHost && isCovered && <HiddenNote />}
            bar={
                onCommand && (
                    <div className={`${styles.controls} bm-clip-controls`}>
                        <ClipButtons
                            isPlaying={clip.playing}
                            time={{ position: time, duration }}
                            onCommand={onCommand}
                        >
                            {onForward && (
                                <IconButton
                                    icon="forward"
                                    label={t('media.forward')}
                                    disabled={isOver}
                                    onClick={onForward}
                                />
                            )}
                            <ClipProgress position={time} duration={duration} />
                        </ClipButtons>
                    </div>
                )
            }
            onContextMenu={isHost ? openAt : undefined}
        >
            {anchor && isHost && (
                <ContextMenu
                    key={anchor.id}
                    anchor={anchor}
                    onClose={close}
                    title={t('media.image')}
                    entries={entries}
                />
            )}
            {isHidden && <div className={`${styles.cover} bm-media-cover`} data-testid="image-cover" />}
            {source && !isHidden && !hasFailed && (
                <EffectCanvas
                    source={source}
                    effects={effects}
                    seed={seed}
                    position={position}
                    isMoving={clip.playing}
                    drawKey={`${clip.since} ${clip.position}`}
                    label={t('media.image')}
                    onFail={() => setHasFailed(true)}
                />
            )}
            {url && !isHidden && showsOriginal && (
                <img
                    className={effectStyles.original}
                    src={url}
                    alt={hasFailed ? t('media.image') : ''}
                    draggable={false}
                />
            )}
            {hasFailed && !isHidden && !showsOriginal && (
                <p className={effectStyles.message}>{t('media.noEffects')}</p>
            )}
        </MediaFrame>
    );
}
