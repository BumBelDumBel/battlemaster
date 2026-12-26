import { useEffect, useEffectEvent, useState } from 'react';
import { useTexts } from '../i18n/texts.ts';
import styles from './Countdown.module.css';

const TICKS = 5;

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
    const countLit = () => Math.min(TICKS, Math.max(0, Math.floor((hostNow() - since) / 1000)));
    const [lit, setLit] = useState(countLit);
    const update = useEffectEvent(() => setLit(countLit()));

    useEffect(() => {
        const interval = setInterval(() => update(), 100);
        return () => clearInterval(interval);
    }, []);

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
