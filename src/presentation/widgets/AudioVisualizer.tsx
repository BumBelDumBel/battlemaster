import { useEffect, useEffectEvent, useRef } from 'react';
import type { AssetSource } from '../gameModules/gameUi.ts';
import styles from './AudioVisualizer.module.css';
import { levelsAt, SPECTRUM_SAMPLE_RATE } from './spectrum.ts';

const BARS = 32;
/** How much of its height a bar keeps from one frame to the next one, so that it does not flicker. */
const INERTIA = 0.82;

interface AudioVisualizerProps {
    assets: AssetSource;
    path: string;
    isPlaying: boolean;
    /** Position in the clip in seconds. */
    position(): number;
}

/**
 * Bars that move with the sound. They are calculated from the file and not from what is being played.
 * Otherwise, they would depend on the volume, and the browser could mute the sound together with them.
 */
export function AudioVisualizer({ assets, path, isPlaying, position }: AudioVisualizerProps) {
    const bars = useRef<HTMLDivElement>(null);
    const samples = useRef<Float32Array | null>(null);
    const currentPosition = useEffectEvent(() => position());

    useEffect(() => {
        // Does not exist in tests.
        if (typeof OfflineAudioContext === 'undefined') return;
        let isObsolete = false;
        const decode = async () => {
            const blob = await assets.load(path);
            const context = new OfflineAudioContext(1, 1, SPECTRUM_SAMPLE_RATE);
            const decoded = await context.decodeAudioData(await blob.arrayBuffer());
            if (!isObsolete) samples.current = decoded.getChannelData(0);
        };
        // Only decorative. If the file is broken, the player itself says so.
        decode().catch(() => undefined);
        return () => {
            isObsolete = true;
            samples.current = null;
        };
    }, [assets, path]);

    useEffect(() => {
        const elements = [...(bars.current?.children ?? [])] as HTMLElement[];
        const isStill = !isPlaying || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (isStill) {
            for (const element of elements) element.style.removeProperty('--level');
            return;
        }
        const heights = elements.map(() => 0);
        const draw = () => {
            if (samples.current) {
                const levels = levelsAt(samples.current, SPECTRUM_SAMPLE_RATE, currentPosition(), BARS);
                elements.forEach((element, index) => {
                    heights[index] = Math.max(levels[index] ?? 0, (heights[index] ?? 0) * INERTIA);
                    element.style.setProperty('--level', heights[index].toFixed(3));
                });
            }
            frame = requestAnimationFrame(draw);
        };
        let frame = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(frame);
    }, [isPlaying]);

    return (
        <div ref={bars} className={`${styles.visualizer} bm-visualizer`} aria-hidden="true">
            {Array.from({ length: BARS }, (_, index) => (
                <span key={index} className={`${styles.bar} bm-visualizer-bar`} />
            ))}
        </div>
    );
}
