import { useState } from 'react';
import type { RunningTimer } from '@/domain/timer.ts';
import { Switch } from '@/presentation/widgets/Choices.tsx';
import { TimerControls } from '@/presentation/widgets/TimerControls.tsx';
import type { HostAction } from '../logic/round.ts';
import type { AnyTimer } from '../logic/settings.ts';
import { useGameTexts } from './texts.ts';

interface AnswerTimerProps {
    /** What is preselected. */
    settings: AnyTimer;
    timer: RunningTimer | null;
    hostNow(): number;
    act(action: HostAction): void;
}

/** The timer can also close answering at the end, if players log in. */
export function AnswerTimer({ settings, timer, hostNow, act }: AnswerTimerProps) {
    const t = useGameTexts();
    const canClose = 'autoLogin' in settings;
    const [autoLogin, setAutoLogin] = useState(canClose && settings.autoLogin);
    return (
        <TimerControls
            preselected={settings.seconds}
            timer={timer}
            hostNow={hostNow}
            onStart={(seconds) => act({ type: 'startTimer', seconds, autoLogin })}
            onStop={() => act({ type: 'stopTimer' })}
        >
            {canClose && <Switch label={t('host.autoLogin')} checked={autoLogin} onChange={setAutoLogin} />}
        </TimerControls>
    );
}
