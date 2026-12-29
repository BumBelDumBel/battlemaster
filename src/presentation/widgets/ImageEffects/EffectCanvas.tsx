import { useEffect, useEffectEvent, useRef } from 'react';
import { framesAt, type Effect } from '@/domain/media/effects.ts';
import { getEffectRenderer, MAX_IMAGE_SIZE } from './EffectRenderer.ts';
import styles from './ImageEffects.module.css';

interface EffectCanvasProps {
    source: HTMLCanvasElement;
    effects: readonly Effect[];
    seed: number;
    /** In seconds. */
    position(): number;
    /** Draws continuously. Otherwise, only if `drawKey` or something else has changed. */
    isMoving: boolean;
    drawKey?: string | number;
    label: string;
    /** The browser cannot draw effects. */
    onFail?(): void;
}

/** Fills its parent, which needs the ratio of the image. */
export function EffectCanvas({
    source,
    effects,
    seed,
    position,
    isMoving,
    drawKey,
    label,
    onFail,
}: EffectCanvasProps) {
    const canvas = useRef<HTMLCanvasElement>(null);

    const draw = useEffectEvent(() => {
        const output = canvas.current;
        if (!output) return;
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
            const frames = framesAt(effects, position(), seed, source.width / source.height);
            getEffectRenderer().draw(source, frames, output);
        } catch {
            onFail?.();
        }
    });

    useEffect(() => draw(), [source, effects, seed, drawKey, isMoving]);

    useEffect(() => {
        if (!canvas.current) return;
        const observer = new ResizeObserver(() => draw());
        observer.observe(canvas.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!isMoving) return;
        let request = requestAnimationFrame(function next() {
            draw();
            request = requestAnimationFrame(next);
        });
        return () => cancelAnimationFrame(request);
    }, [isMoving]);

    return <canvas ref={canvas} className={styles.canvas} role="img" aria-label={label} />;
}
