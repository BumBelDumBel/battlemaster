import { useEffect, useRef, useState } from 'react';
import { useTexts } from '../i18n/texts.ts';
import styles from './Question.module.css';

/** How often everyone else gets the position while it is being dragged. */
const INTERVAL_MS = 200;
/** The very end would count as "ended", and start the clip from the beginning. */
const END_MARGIN = 0.1;
const STEP = 1;
const LARGE_STEP = 5;

interface ClipScrubberProps {
    /** In seconds. */
    position: number;
    duration: number;
    onSeek(position: number): void;
}

/** A progress bar with which the host goes to another position, for everyone. */
export function ClipScrubber({ position, duration, onSeek }: ClipScrubberProps) {
    const t = useTexts();
    /** While dragging. */
    const [dragged, setDragged] = useState<number | null>(null);
    const lastSent = useRef(0);
    const max = Math.max(0, duration - END_MARGIN);
    const limit = (value: number) => Math.min(Math.max(value, 0), max);

    const finish = () => {
        if (dragged === null) return;
        setDragged(null);
        onSeek(dragged);
    };
    // The mouse might be released somewhere else.
    const latestFinish = useRef(finish);
    useEffect(() => {
        latestFinish.current = finish;
    });
    useEffect(() => {
        const release = () => latestFinish.current();
        window.addEventListener('pointerup', release);
        window.addEventListener('pointercancel', release);
        return () => {
            window.removeEventListener('pointerup', release);
            window.removeEventListener('pointercancel', release);
        };
    }, []);

    return (
        <input
            type="range"
            className={`${styles.scrubber} bm-clip-progress`}
            aria-label={t('media.position')}
            min={0}
            max={max || 1}
            step="any"
            disabled={max === 0}
            value={dragged ?? Math.min(position, max)}
            onChange={({ target }) => {
                const value = limit(Number(target.value));
                setDragged(value);
                if (Date.now() - lastSent.current < INTERVAL_MS) return;
                lastSent.current = Date.now();
                onSeek(value);
            }}
            onKeyDown={(event) => {
                const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
                if (direction === undefined) return;
                event.preventDefault();
                onSeek(limit(position + direction * (event.shiftKey ? LARGE_STEP : STEP)));
            }}
            // Other keys of the browser, e.g. for the beginning and the end.
            onKeyUp={finish}
        />
    );
}
