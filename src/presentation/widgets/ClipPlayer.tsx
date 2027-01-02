import { useCallback, useEffect, useEffectEvent, useRef, useState, type SyntheticEvent } from 'react';
import { effectsLength } from '@/domain/media/effects.ts';
import { CLIP_AT_START, clipPosition, type Clip, type ClipCommand } from '@/domain/media/clips.ts';
import type { AssetSource } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { useAssetUrl } from '../state/useAssetUrl.ts';
import { applyVolume, useVolume } from '../state/volume.ts';
import { AudioVisualizer } from './AudioVisualizer.tsx';
import { ClipButtons, ClipProgress, useClipEntries } from './ClipControls.tsx';
import { ClipScrubber } from './ClipScrubber.tsx';
import { Button, IconButton } from './Button.tsx';
import { ContextMenu, useMenuAnchor } from './ContextMenu.tsx';
import { VideoEffects, type EffectsOfVideo } from './ImageEffects/VideoEffects.tsx';
import { MediaFrame } from './MediaFrame.tsx';
import { AssetError, HiddenNote, useCoverEntry } from './Question.tsx';
import styles from './Question.module.css';
import { ClipVolumeSlider } from './VolumeSlider.tsx';

/** Smaller differences are not worth an audible jump while a clip is playing. */
const TOLERATED_SECONDS = 0.3;

interface ClipPlayerProps {
    kind: 'video' | 'audio';
    assets: AssetSource;
    path: string;
    clip: Clip | undefined;
    /** Current time of the host in milliseconds. */
    hostNow(): number;
    /** See `MediaFrame`. */
    phase: string;
    /** Players must not see it. */
    isCovered?: boolean;
    /** Only for the host. Players can only change their volume. */
    onCommand?: ((command: ClipCommand) => void) | undefined;
    /** Only as long as the host may go to another position. */
    onSeek?: ((position: number) => void) | undefined;
    /** Only as long as the host may cover it. */
    onCover?: ((covered: boolean) => void) | undefined;
    /** Only for videos. */
    effects?: EffectsOfVideo | undefined;
    /** Lets the effects run out quickly. Only as long as the host may do this. */
    onRemoveEffects?: (() => void) | undefined;
}

/** A video or audio that plays for everyone at the same time, controlled by the host. */
export function ClipPlayer({
    kind,
    assets,
    path,
    clip = CLIP_AT_START,
    hostNow,
    phase,
    isCovered = false,
    onCommand,
    onSeek,
    onCover,
    effects,
    onRemoveEffects,
}: ClipPlayerProps) {
    const t = useTexts();
    const asset = useAssetUrl(assets, path);
    const element = useRef<HTMLMediaElement>(null);
    /** The effects need it while rendering. */
    const [video, setVideo] = useState<HTMLVideoElement | null>(null);
    const setElement = useCallback((media: HTMLMediaElement | null) => {
        element.current = media;
        setVideo(media instanceof HTMLVideoElement ? media : null);
    }, []);
    const volume = useVolume((state) => state.volume);
    const [wasRefused, setWasRefused] = useState(false);
    /** A stopped clip must not offer to be played, as only the host decides about that. */
    const isBlocked = wasRefused && clip.playing;
    /** The start time of the clip that has been played until its end. */
    const [endedSince, setEndedSince] = useState<number | null>(null);
    const [ratio, setRatio] = useState<number | null>(null);
    const [time, setTime] = useState({ position: 0, duration: 0 });
    const { anchor, openAt, close } = useMenuAnchor();
    const coverEntry = useCoverEntry(isCovered, kind === 'video' ? onCover : undefined);
    const clipEntries = useClipEntries(clip.playing, onCommand);
    const url = asset.status === 'loaded' ? asset.url : undefined;

    /** Brings the element into the state that is dictated by the host. */
    const synchronize = useEffectEvent(() => {
        const media = element.current;
        if (!media) return;
        const position = clipPosition(clip, hostNow());
        if (!clip.playing) {
            media.pause();
            // Always exact, as the delays of every start would add up otherwise.
            if (media.currentTime !== position) media.currentTime = position;
            return;
        }
        if (position >= media.duration) {
            // Playing it would start it from the beginning.
            media.pause();
            media.currentTime = media.duration;
            onCommand?.('ended');
            return;
        }
        if (Math.abs(media.currentTime - position) > TOLERATED_SECONDS || position === 0) {
            media.currentTime = position;
        }
        media.play().then(
            () => setWasRefused(false),
            (error: unknown) => {
                // Browsers refuse sound until the user has clicked on the page once.
                if (error instanceof DOMException && error.name === 'NotAllowedError') setWasRefused(true);
            },
        );
    });

    useEffect(() => synchronize(), [url, clip.playing, clip.position, clip.since]);

    useEffect(() => {
        if (element.current) applyVolume(element.current, volume);
    }, [url, volume]);

    if (asset.status === 'failed') return <AssetError path={path} />;

    const isVisiblyPlaying = clip.playing && endedSince !== clip.since && !isBlocked;
    const showTime = ({ currentTarget: media }: SyntheticEvent<HTMLMediaElement>) =>
        setTime({
            position: media.currentTime,
            duration: Number.isFinite(media.duration) ? media.duration : 0,
        });
    const events = {
        // The file might need some time to load while the clip is already running for the others.
        onLoadedMetadata: (event: SyntheticEvent<HTMLMediaElement>) => {
            showTime(event);
            const media = event.currentTarget;
            if (media instanceof HTMLVideoElement && media.videoWidth && media.videoHeight) {
                setRatio(media.videoWidth / media.videoHeight);
            }
            synchronizeAfterLoading();
        },
        onTimeUpdate: showTime,
        onEnded: () => {
            setEndedSince(clip.since);
            if (clip.playing) onCommand?.('ended');
        },
    };
    // Effect events may only be called by effects, but the reason here is the same.
    const synchronizeAfterLoading = () => {
        const media = element.current;
        if (media && clip.playing) media.currentTime = clipPosition(clip, hostNow());
    };
    const activate = () => {
        element.current?.play().then(
            () => {
                synchronizeAfterLoading();
                setWasRefused(false);
            },
            // Still refused, or stopped by the host in the meantime.
            () => undefined,
        );
    };

    const hasEffects =
        effects !== undefined && !effects.removal && time.position < effectsLength(effects.effects);
    const removeEntry = onRemoveEffects
        ? [
              {
                  icon: 'forward',
                  label: t('media.removeEffects'),
                  disabled: !hasEffects,
                  onSelect: onRemoveEffects,
              } as const,
          ]
        : [];
    const onContextMenu = onCommand && openAt;
    const menu = onCommand && anchor && (
        <ContextMenu
            key={anchor.id}
            anchor={anchor}
            onClose={close}
            title={t(`media.${kind}`)}
            entries={[...clipEntries, ...removeEntry, ...coverEntry]}
        />
    );

    const progress = onSeek ? (
        <ClipScrubber
            {...time}
            onSeek={(position) => {
                // Not only after the browser has got there.
                setTime({ ...time, position });
                onSeek(position);
            }}
        />
    ) : (
        <ClipProgress {...time} />
    );

    const controls = (
        <div className={`${styles.controls} bm-clip-controls`}>
            {onCommand && (
                <ClipButtons isPlaying={clip.playing} time={time} onCommand={onCommand}>
                    {onRemoveEffects && (
                        <IconButton
                            icon="forward"
                            label={t('media.removeEffects')}
                            disabled={!hasEffects}
                            onClick={onRemoveEffects}
                        />
                    )}
                    {kind === 'video' && progress}
                </ClipButtons>
            )}
            <ClipVolumeSlider />
        </div>
    );
    const activation = isBlocked && (
        <div className={styles.activate}>
            <ActivateSound onClick={activate} />
        </div>
    );

    if (kind === 'video') {
        return (
            <MediaFrame
                kind="video"
                ratio={ratio}
                phase={phase}
                className="bm-clip"
                isPlaying={isVisiblyPlaying}
                overlay={
                    <>
                        {onCommand && isCovered && <HiddenNote />}
                        {activation}
                    </>
                }
                bar={controls}
                onContextMenu={onContextMenu}
            >
                <video
                    ref={setElement}
                    src={url}
                    preload="auto"
                    playsInline
                    disablePictureInPicture
                    disableRemotePlayback
                    {...events}
                />
                {effects && video && (
                    <VideoEffects
                        {...effects}
                        video={video}
                        clip={clip}
                        hostNow={hostNow}
                        isHost={onCommand !== undefined}
                    />
                )}
                {!onCommand && (isCovered || isBlocked) && (
                    <div
                        className={`${styles.cover} bm-media-cover bm-video-cover`}
                        data-testid="video-cover"
                    />
                )}
                {menu}
            </MediaFrame>
        );
    }
    return (
        <div
            className={`${styles.clip} bm-clip`}
            data-kind="audio"
            data-playing={isVisiblyPlaying || undefined}
            onContextMenu={onContextMenu}
        >
            {menu}
            <audio ref={setElement} src={url} preload="auto" {...events} />
            <div className={styles.sound}>
                <AudioVisualizer
                    assets={assets}
                    path={path}
                    isPlaying={isVisiblyPlaying}
                    position={() => element.current?.currentTime ?? 0}
                />
                {activation}
            </div>
            {progress}
            {controls}
        </div>
    );
}

function ActivateSound({ onClick }: { onClick(): void }) {
    const t = useTexts();
    return (
        <Button look="primary" icon="volume" onClick={onClick}>
            {t('media.activateSound')}
        </Button>
    );
}
