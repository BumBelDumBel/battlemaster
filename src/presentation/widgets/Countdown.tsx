import { useTexts } from '../i18n/texts.ts';
import styles from './Countdown.module.css';
import { litTicks, TICKS, usePassedSeconds, type TimerSpan } from './useLitTicks.ts';

interface CountdownProps {
    /** Null if it is not running. */
    timer: TimerSpan | null;
    /** Current time of the host in milliseconds. */
    hostNow(): number;
}

/** Counts down in numbers. The last seconds are ticks that light up one after another. */
export function Countdown({ timer, hostNow }: CountdownProps) {
    if (timer === null) return null;
    return <RunningCountdown key={timer.since} timer={timer} hostNow={hostNow} />;
}

function RunningCountdown({ timer, hostNow }: CountdownProps & { timer: TimerSpan }) {
    const t = useTexts();
    const passed = usePassedSeconds(timer, hostNow);
    const lit = litTicks(timer, passed);

    return (
        <div
            className={`${styles.countdown} bm-countdown`}
            role="img"
            aria-label={t('countdown', { count: passed, total: timer.seconds })}
            data-over={lit === TICKS || undefined}
        >
            {lit === null ? (
                <span className={`${styles.number} bm-countdown-number`}>{timer.seconds - passed}</span>
            ) : (
                Array.from({ length: TICKS }, (_, index) => (
                    <span
                        key={index}
                        className={`${styles.tick} bm-countdown-tick`}
                        data-lit={index < lit || undefined}
                    />
                ))
            )}
        </div>
    );
}
