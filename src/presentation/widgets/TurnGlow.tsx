import { useState } from 'react';
import styles from './TurnGlow.module.css';
import { litTicks, TICKS, usePassedSeconds, type TimerSpan } from './useLitTicks.ts';

interface TurnGlowProps {
    /** Always rendered, so that the glow can fade when the turn is over. */
    isOn: boolean;
    /** See `Countdown`. */
    timer: TimerSpan | null;
    hostNow(): number;
}

/**
 * Lights up the borders of the screen behind everything else, so that nobody misses their turn. In the
 * last seconds of the timer, it pulsates with every tick. The last one is red, and stays until the turn is
 * over.
 */
export function TurnGlow({ isOn, timer, hostNow }: TurnGlowProps) {
    // The timer is already gone when its glow has to fade.
    const [lastTimer, setLastTimer] = useState(timer);
    if (isOn && timer?.since !== lastTimer?.since) setLastTimer(timer);

    const shownTimer = isOn ? timer : lastTimer;
    if (shownTimer === null) return isOn && <SteadyGlow />;
    return <TimedGlow key={shownTimer.since} isOn={isOn} timer={shownTimer} hostNow={hostNow} />;
}

function SteadyGlow() {
    return <div className={`${styles.glow} bm-turn-glow`} aria-hidden="true" />;
}

function TimedGlow({ isOn, timer, hostNow }: TurnGlowProps & { timer: TimerSpan }) {
    const passed = usePassedSeconds(timer, hostNow);
    // A timer that was not needed until its end must not become red later.
    const [passedAtEnd, setPassedAtEnd] = useState<number | null>(null);
    if (!isOn && passedAtEnd === null) setPassedAtEnd(passed);

    const lit = litTicks(timer, passedAtEnd ?? passed);
    const isOver = lit === TICKS;
    if (!isOn && !isOver) return null;
    if (lit === null) return <SteadyGlow />;
    return (
        <div
            // Starts the animation again.
            key={lit}
            className={`${styles.glow} bm-turn-glow`}
            data-ticking
            data-over={isOver || undefined}
            data-fading={!isOn || undefined}
            aria-hidden="true"
        />
    );
}
