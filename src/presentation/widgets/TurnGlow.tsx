import styles from './TurnGlow.module.css';
import { TICKS, useLitTicks } from './useLitTicks.ts';

interface TurnGlowProps {
    /** When the timer was started, see `Countdown`. */
    since: number | null;
    hostNow(): number;
}

/**
 * Lights up the borders of the screen behind everything else, so that nobody misses their turn. While
 * the timer is running, it pulsates with every tick.
 */
export function TurnGlow({ since, hostNow }: TurnGlowProps) {
    if (since === null) return <div className={`${styles.glow} bm-turn-glow`} aria-hidden="true" />;
    return <TimedGlow key={since} since={since} hostNow={hostNow} />;
}

function TimedGlow({ since, hostNow }: TurnGlowProps & { since: number }) {
    const lit = useLitTicks(since, hostNow);
    return (
        <div
            // Starts the animation again.
            key={lit}
            className={`${styles.glow} bm-turn-glow`}
            data-ticking
            data-over={lit === TICKS || undefined}
            aria-hidden="true"
        />
    );
}
