import { useEffect, useEffectEvent, useState } from 'react';
import type { RoundTime } from '@/application/hosting/HostSession.ts';
import { useTexts } from '../i18n/texts.ts';

/** "1:05", or "1:02:05" with hours. */
export function formatDuration(milliseconds: number): string {
    const seconds = Math.max(0, Math.floor(milliseconds / 1000));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    const twoDigits = (value: number) => String(value).padStart(2, '0');
    const rest = twoDigits(seconds % 60);
    return hours > 0 ? `${hours}:${twoDigits(minutes)}:${rest}` : `${minutes}:${rest}`;
}

interface QuestionTimerProps {
    time: RoundTime;
    className?: string | undefined;
}

/** How long the current question has been going on. Stops when the round is finished. Only for the host. */
export function QuestionTimer({ time: { since, until }, className = '' }: QuestionTimerProps) {
    const t = useTexts();
    const textNow = () => formatDuration((until ?? Date.now()) - since);
    const [running, setRunning] = useState(textNow);
    const update = useEffectEvent(() => setRunning(textNow()));

    useEffect(() => {
        if (until !== null) return;
        // Only renders again if the text is different.
        const interval = setInterval(() => update(), 200);
        return () => clearInterval(interval);
    }, [until]);

    return (
        <p className={`${className} bm-question-timer`} role="timer" aria-label={t('battle.questionTimer')}>
            {until === null ? running : textNow()}
        </p>
    );
}
