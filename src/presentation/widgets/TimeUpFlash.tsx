import styles from './TimeUpFlash.module.css';
import { usePassedSeconds, type TimerSpan } from './useLitTicks.ts';

interface TimeUpFlashProps {
    /** See `Countdown`. */
    timer: TimerSpan | null;
    hostNow(): number;
}

/** Colors the whole screen once, at the moment the timer runs out. */
export function TimeUpFlash({ timer, hostNow }: TimeUpFlashProps) {
    if (timer === null) return null;
    return <Flash key={timer.since} timer={timer} hostNow={hostNow} />;
}

function Flash({ timer, hostNow }: TimeUpFlashProps & { timer: TimerSpan }) {
    const isOver = usePassedSeconds(timer, hostNow) >= timer.seconds;
    return isOver && <div className={`${styles.flash} bm-time-up`} aria-hidden="true" />;
}
