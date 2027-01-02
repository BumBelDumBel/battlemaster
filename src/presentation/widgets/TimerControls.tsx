import { useState, type ReactNode } from 'react';
import type { RunningTimer, TimerSeconds } from '@/domain/timer.ts';
import { useTexts } from '../i18n/texts.ts';
import { Button } from './Button.tsx';
import { Countdown } from './Countdown.tsx';
import { SecondsChoice } from './SecondsChoice.tsx';
import styles from './TimerControls.module.css';

interface TimerControlsProps {
    /** All of them, if left out. */
    lengths?: readonly TimerSeconds[];
    /** The choice only applies to the timer that is started. */
    preselected: TimerSeconds;
    timer: RunningTimer | null;
    hostNow(): number;
    onStart(seconds: TimerSeconds): void;
    onStop(): void;
    /** More settings of the timer. */
    children?: ReactNode;
}

/** Lets the host start a timer, also if one is already running. */
export function TimerControls({
    lengths,
    preselected,
    timer,
    hostNow,
    onStart,
    onStop,
    children,
}: TimerControlsProps) {
    const t = useTexts();
    const [seconds, setSeconds] = useState(preselected);
    return (
        <div className={styles.timer}>
            <SecondsChoice
                isStretched
                {...(lengths && { lengths })}
                label={t('timer.length')}
                value={seconds}
                onChange={setSeconds}
            />
            {children}
            <div className={styles.buttons}>
                <Button icon="clock" onClick={() => onStart(seconds)}>
                    {timer === null ? t('timer.start') : t('timer.restart')}
                </Button>
                {timer && (
                    <Button icon="stop" onClick={onStop}>
                        {t('timer.stop')}
                    </Button>
                )}
            </div>
            <Countdown timer={timer} hostNow={hostNow} />
        </div>
    );
}
