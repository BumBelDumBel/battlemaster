import styles from './TurnGlow.module.css';
import { litTicks, TICKS, usePassedSeconds, type TimerSpan } from './useLitTicks.ts';

interface TurnGlowProps {
    /** See `Countdown`. */
    timer: TimerSpan | null;
    hostNow(): number;
}

/**
 * Lights up the borders of the screen behind everything else, so that nobody misses their turn. In the
 * last seconds of the timer, it pulsates with every tick.
 */
export function TurnGlow({ timer, hostNow }: TurnGlowProps) {
    if (timer === null) return <SteadyGlow />;
    return <TimedGlow key={timer.since} timer={timer} hostNow={hostNow} />;
}

function SteadyGlow() {
    return <div className={`${styles.glow} bm-turn-glow`} aria-hidden="true" />;
}

function TimedGlow({ timer, hostNow }: TurnGlowProps & { timer: TimerSpan }) {
    const lit = litTicks(timer, usePassedSeconds(timer, hostNow));
    if (lit === null) return <SteadyGlow />;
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
