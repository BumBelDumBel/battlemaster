import { useState } from 'react';
import { Button } from '@/presentation/widgets/Button.tsx';
import { Switch } from '@/presentation/widgets/Choices.tsx';
import { Countdown } from '@/presentation/widgets/Countdown.tsx';
import type { HostAction, RunningTimer } from '../logic/round.ts';
import type { AnyTimer } from '../logic/settings.ts';
import styles from './Round.module.css';
import { SecondsChoice } from './SettingsFields.tsx';
import { useGameTexts } from './texts.ts';

interface TimerControlsProps {
    /** What is preselected. The choice only applies to the timer that is started. */
    settings: AnyTimer;
    timer: RunningTimer | null;
    hostNow(): number;
    act(action: HostAction): void;
}

/** Lets the host start a timer, also if one was already started automatically. */
export function TimerControls({ settings, timer, hostNow, act }: TimerControlsProps) {
    const t = useGameTexts();
    const canClose = 'autoLogin' in settings;
    const [seconds, setSeconds] = useState(settings.seconds);
    const [autoLogin, setAutoLogin] = useState(canClose && settings.autoLogin);
    return (
        <div className={styles.timer}>
            <SecondsChoice isStretched label={t('host.timerLength')} value={seconds} onChange={setSeconds} />
            {canClose && <Switch label={t('host.autoLogin')} checked={autoLogin} onChange={setAutoLogin} />}
            <div className={styles.buttons}>
                <Button icon="clock" onClick={() => act({ type: 'startTimer', seconds, autoLogin })}>
                    {timer === null ? t('host.startTimer') : t('host.restartTimer')}
                </Button>
                {timer && (
                    <Button icon="stop" onClick={() => act({ type: 'stopTimer' })}>
                        {t('host.stopTimer')}
                    </Button>
                )}
            </div>
            <Countdown timer={timer} hostNow={hostNow} />
        </div>
    );
}
