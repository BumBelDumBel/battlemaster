import { useEffect, useEffectEvent, useRef } from 'react';
import { framesAt, type Effect } from '@/domain/media/effects.ts';
import { getEffectRenderer, MAX_IMAGE_SIZE, sizeOf, type EffectSource } from './EffectRenderer.ts';
import styles from './ImageEffects.module.css';

/** Otherwise, there is no picture, e.g. because it is loading or going to another position. */
const hasPicture = (source: EffectSource) =>
    !(source instanceof HTMLVideoElement) || source.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;

interface EffectCanvasProps {
    source: EffectSource;
    effects: readonly Effect[];
    seed: number;
    /** In seconds. Of a video, usually its own position. */
    position(): number;
    /** Draws continuously. Otherwise, only if `drawKey` or something else has changed. */
    isMoving: boolean;
    drawKey?: string | number;
    label: string;
    /** Before each picture. Nothing is drawn if the result is false. */
    onDraw?(position: number): boolean;
    /** The browser cannot draw effects. */
    onFail?(): void;
}

/** Fills its parent, which needs the ratio of the image or video. */
export function EffectCanvas({
    source,
    effects,
    seed,
    position,
    isMoving,
    drawKey,
    label,
    onDraw,
    onFail,
}: EffectCanvasProps) {
    const canvas = useRef<HTMLCanvasElement>(null);
    /** What was drawn the last time. */
    const drawn = useRef({ picture: -1, position: -1 });

    const draw = useEffectEvent(() => {
        const output = canvas.current;
        if (!output) return;
        const now = position();
        if (onDraw?.(now) === false || !hasPicture(source)) return;
        const { clientWidth, clientHeight } = output;
        const scale = Math.min(
            window.devicePixelRatio || 1,
            MAX_IMAGE_SIZE / Math.max(clientWidth, clientHeight, 1),
        );
        const width = Math.round(clientWidth * scale);
        const height = Math.round(clientHeight * scale);
        if (output.width !== width || output.height !== height) {
            output.width = width;
            output.height = height;
        }
        try {
            const size = sizeOf(source);
            const frames = framesAt(effects, now, seed, size.width / size.height);
            getEffectRenderer().draw(source, frames, output);
        } catch {
            onFail?.();
        }
    });

    /** The screen shows several pictures for each one of a video, which would all be the same. */
    const drawIfNew = useEffectEvent(() => {
        if (source instanceof HTMLVideoElement) {
            const next = {
                picture: source.getVideoPlaybackQuality().totalVideoFrames,
                position: source.paused ? position() : 0,
            };
            const { picture, position: last } = drawn.current;
            if (next.picture === picture && next.position === last) return;
            drawn.current = next;
        }
        draw();
    });

    useEffect(() => draw(), [source, effects, seed, drawKey, isMoving]);

    useEffect(() => {
        if (!(source instanceof HTMLVideoElement)) return;
        const events = ['loadeddata', 'seeking', 'seeked'] as const;
        const listener = () => draw();
        for (const event of events) source.addEventListener(event, listener);
        return () => {
            for (const event of events) source.removeEventListener(event, listener);
        };
    }, [source]);

    useEffect(() => {
        if (!canvas.current) return;
        const observer = new ResizeObserver(() => draw());
        observer.observe(canvas.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!isMoving) return;
        let request = requestAnimationFrame(function next() {
            drawIfNew();
            request = requestAnimationFrame(next);
        });
        return () => cancelAnimationFrame(request);
    }, [isMoving]);

    return <canvas ref={canvas} className={styles.canvas} role="img" aria-label={label} />;
}
