import { useEffect, useState } from 'react';
import type { Clip } from '@/domain/media/clips.ts';
import { effectsLength, effectsPosition, type Effect, type Removal } from '@/domain/media/effects.ts';
import { useTexts } from '../../i18n/texts.ts';
import { EffectCanvas } from './EffectCanvas.tsx';
import { forgetSource } from './EffectRenderer.ts';
import styles from './ImageEffects.module.css';

/** The effects of a video that is played for everyone. */
export interface EffectsOfVideo {
    effects: readonly Effect[];
    /** For everything random. */
    seed: number;
    /** Missing as long as the host has not removed them. */
    removal: Removal | undefined;
    /** There is nothing to hide anymore. */
    isSolved: boolean;
}

interface VideoEffectsProps extends EffectsOfVideo {
    video: HTMLVideoElement;
    clip: Clip;
    /** Current time of the host in milliseconds. */
    hostNow(): number;
    isHost: boolean;
}

/**
 * Lies on top of a video as long as it has effects, and makes the video itself invisible. They follow the position
 * that is really shown. So if a video has to load, it does not get clearer meanwhile.
 */
export function VideoEffects({
    video,
    clip,
    effects,
    seed,
    removal,
    isSolved,
    hostNow,
    isHost,
}: VideoEffectsProps) {
    const t = useTexts();
    const [hasFailed, setHasFailed] = useState(false);
    const [canvas, setCanvas] = useState<HTMLDivElement | null>(null);
    const length = effectsLength(effects);

    useEffect(() => () => forgetSource(video), [video]);

    if (hasFailed) {
        // Without effects, players would have an advantage.
        return isHost || isSolved ? null : <p className={styles.message}>{t('media.noEffects')}</p>;
    }
    return (
        <div ref={setCanvas} className={styles.onVideo} data-effects>
            {canvas && (
                <EffectCanvas
                    source={video}
                    effects={effects}
                    seed={seed}
                    position={() => effectsPosition(video.currentTime, length, removal, hostNow())}
                    // Also while they are being removed from a stopped video.
                    isMoving={clip.playing || removal !== undefined}
                    drawKey={`${clip.since} ${clip.position}`}
                    label={t('media.video')}
                    onDraw={(position) => {
                        // Immediately and without React, so that the original never flashes up.
                        const isOver = position >= length;
                        canvas.toggleAttribute('data-effects', !isOver);
                        return !isOver;
                    }}
                    onFail={() => setHasFailed(true)}
                />
            )}
        </div>
    );
}
