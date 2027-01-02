import { useEffect, useEffectEvent, useState, type CSSProperties } from 'react';
import { effectsLength, hasRandomness, strengthAt, type Effect } from '@/domain/media/effects.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import type { AssetSource } from '../../gameModules/gameUi.ts';
import { useTexts } from '../../i18n/texts.ts';
import { useAssetUrl } from '../../state/useAssetUrl.ts';
import { Button, IconButton } from '../Button.tsx';
import { formatTime } from '../ClipControls.tsx';
import { EffectCanvas } from './EffectCanvas.tsx';
import { sizeOf } from './EffectRenderer.ts';
import { exampleSource } from './exampleSource.ts';
import styles from './ImageEffects.module.css';
import { useEffectNames } from './useEffectNames.ts';
import { useEffectSource } from './useEffectSource.ts';

const TIME_INTERVAL_MS = 50;

const CURVE_STEPS = 100;

/** The area below the strength over time. */
function curvePoints(effect: Effect, duration: number): string {
    const heights = Array.from({ length: CURVE_STEPS + 1 }, (_, step) => {
        const strength = strengthAt(effect, (step / CURVE_STEPS) * duration);
        return `${step},${(1 - strength).toFixed(3)}`;
    });
    return `0,1 ${heights.join(' ')} ${CURVE_STEPS},1`;
}

function goToInVideo(video: HTMLVideoElement, start: number, plays: boolean): void {
    video.currentTime = start;
    // It might be stopped before it has started.
    if (plays) video.play().catch(() => undefined);
    else video.pause();
}

interface EffectPreviewProps {
    /** An example is shown without a path. */
    path: string | undefined;
    kind?: 'image' | 'video';
    assets: AssetSource;
    effects: readonly Effect[];
    seed: number;
    /** Gets another random number. */
    onRoll?: (() => void) | undefined;
}

/** Shows exactly what players will see. */
export function EffectPreview({ path, kind = 'image', assets, effects, seed, onRoll }: EffectPreviewProps) {
    const t = useTexts();
    const { nameOf } = useEffectNames();
    const asset = useAssetUrl(assets, path);
    const file = useEffectSource(asset.status === 'loaded' ? asset.url : undefined, path, kind);
    const [example] = useState(exampleSource);
    const source = path === undefined || asset.status === 'failed' ? example : file;
    const duration = effectsLength(effects);
    const size = source && sizeOf(source);
    const video = source instanceof HTMLVideoElement ? source : null;
    const videoLength = video && Number.isFinite(video.duration) ? video.duration : Infinity;
    /** A video can be over before its effects are. */
    const end = Math.min(duration, videoLength);
    /** `since` is null as long as it is stopped. */
    const [clip, setClip] = useState<{ start: number; since: number | null }>({ start: 0, since: null });
    const [time, setTime] = useState(0);
    const [hasFailed, setHasFailed] = useState(false);
    const isPlaying = clip.since !== null;
    const position = () =>
        Math.min(
            end,
            // While it goes to another position, it already has the new one.
            video?.currentTime ??
                clip.start + (clip.since === null ? 0 : (performance.now() - clip.since) / 1000),
        );

    const goTo = (start: number, plays: boolean) => {
        setClip({ start, since: plays ? performance.now() : null });
        setTime(start);
        if (video) goToInVideo(video, start, plays);
    };
    const update = useEffectEvent(() => {
        const now = position();
        if (now >= end || video?.ended) goTo(end, false);
        else setTime(now);
    });
    useEffect(() => {
        if (!isPlaying) return;
        const timer = setInterval(() => update(), TIME_INTERVAL_MS);
        return () => clearInterval(timer);
    }, [isPlaying]);

    const shown = Math.min(time, end);
    const percent = (seconds: number) => `${duration > 0 ? (seconds / duration) * 100 : 0}%`;
    return (
        <div className={`${styles.preview} bm-effect-preview`} role="group" aria-label={t('effects.preview')}>
            {source && size && (
                <div
                    className={styles.screen}
                    style={{ '--ratio': size.width / size.height } as CSSProperties}
                >
                    {hasFailed ? (
                        <p className={styles.message}>{t('effects.notPossible')}</p>
                    ) : (
                        <EffectCanvas
                            source={source}
                            effects={effects}
                            seed={seed}
                            position={position}
                            isMoving={isPlaying}
                            drawKey={clip.start}
                            label={t('effects.preview')}
                            onFail={() => setHasFailed(true)}
                        />
                    )}
                </div>
            )}
            <div className={styles.controls}>
                {isPlaying ? (
                    <IconButton icon="stop" label={t('media.stop')} onClick={() => goTo(position(), false)} />
                ) : (
                    <IconButton
                        icon="play"
                        label={t('media.play')}
                        disabled={duration === 0}
                        onClick={() => goTo(shown >= end ? 0 : shown, true)}
                    />
                )}
                <input
                    type="range"
                    aria-label={t('media.position')}
                    min={0}
                    max={duration || 1}
                    step={0.05}
                    disabled={duration === 0}
                    value={shown}
                    onChange={({ target }) => goTo(Math.min(Number(target.value), end), false)}
                />
                <span className={styles.time}>
                    {formatTime(shown)} / {formatTime(duration)}
                </span>
            </div>
            {end < duration && (
                <p className={styles.hint}>
                    {t('effects.longerThanVideo', {
                        seconds: formatNumber(Math.round(videoLength * 10) / 10),
                    })}
                </p>
            )}
            {effects.length > 0 && (
                <div className={styles.timeline} aria-hidden="true">
                    {effects.map((effect, index) => (
                        <div key={index} className={styles.track}>
                            <svg
                                className={styles.strength}
                                viewBox={`0 0 ${CURVE_STEPS} 1`}
                                preserveAspectRatio="none"
                            >
                                <polygon points={curvePoints(effect, duration)} />
                            </svg>
                            <span className={styles.name}>{nameOf(effect.type)}</span>
                        </div>
                    ))}
                    <span className={styles.marker} style={{ left: percent(shown) }} />
                </div>
            )}
            {onRoll && hasRandomness(effects) && (
                <Button className={styles.roll} icon="shuffle" title={t('effects.rollHint')} onClick={onRoll}>
                    {t('effects.roll')}
                </Button>
            )}
        </div>
    );
}
