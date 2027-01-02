import { useState, type CSSProperties } from 'react';
import { useTexts } from '../i18n/texts.ts';
import styles from './TimeBar.module.css';

interface TimeBarProps {
    /** When the time is over, as time of the host in milliseconds. Null if it does not run. */
    until: number | null;
    /** What is left of a time that was halted, in milliseconds. */
    remaining?: number | null;
    /** The whole time. */
    seconds: number;
    hostNow(): number;
}

/** The time that is left, for times that are too short for reading numbers. Empty if there is none. */
export function TimeBar({ until, remaining = null, seconds, hostNow }: TimeBarProps) {
    const t = useTexts();
    const shareOf = (milliseconds: number) => Math.min(1, Math.max(0, milliseconds / (seconds * 1000)));
    return (
        <div
            className={`${styles.bar} bm-time-bar`}
            role="img"
            aria-label={t('timeBar')}
            data-halted={(until === null && remaining !== null) || undefined}
        >
            {until !== null ? (
                <RunningTime key={until} left={until - hostNow()} shareOf={shareOf} />
            ) : (
                <div className={styles.rest} style={{ '--from': shareOf(remaining ?? 0) } as CSSProperties} />
            )}
        </div>
    );
}

/** The browser moves it, so that it stays smooth. */
function RunningTime({ left, shareOf }: { left: number; shareOf(milliseconds: number): number }) {
    const [start] = useState(left);
    return (
        <div
            className={styles.rest}
            data-running
            style={
                { '--from': shareOf(start), animationDuration: `${Math.max(0, start)}ms` } as CSSProperties
            }
        />
    );
}
