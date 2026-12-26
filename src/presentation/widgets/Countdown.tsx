import { useTexts } from '../i18n/texts.ts';
import styles from './Countdown.module.css';
import { TICKS, useLitTicks } from './useLitTicks.ts';

interface CountdownProps {
    /** Time of the host in milliseconds when it was started. Null if it is not running. */
    since: number | null;
    /** Current time of the host in milliseconds. */
    hostNow(): number;
}

/** Five ticks that light up one after another, one per second. Nothing happens at the end. */
export function Countdown({ since, hostNow }: CountdownProps) {
    if (since === null) return null;
    return <Ticks key={since} since={since} hostNow={hostNow} />;
}

function Ticks({ since, hostNow }: CountdownProps & { since: number }) {
    const t = useTexts();
    const lit = useLitTicks(since, hostNow);

    return (
        <div
            className={`${styles.countdown} bm-countdown`}
            role="img"
            aria-label={t('countdown', { count: lit, total: TICKS })}
            data-over={lit === TICKS || undefined}
        >
            {Array.from({ length: TICKS }, (_, index) => (
                <span
                    key={index}
                    className={`${styles.tick} bm-countdown-tick`}
                    data-lit={index < lit || undefined}
                />
            ))}
        </div>
    );
}
