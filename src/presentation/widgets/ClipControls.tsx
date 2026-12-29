import type { ReactNode } from 'react';
import type { ClipCommand } from '@/domain/media/clips.ts';
import { useTexts } from '../i18n/texts.ts';
import { IconButton } from './Button.tsx';
import type { MenuEntry } from './ContextMenu.tsx';
import styles from './Question.module.css';

export interface ClipTime {
    /** In seconds. */
    position: number;
    duration: number;
}

/** The first entries in the menu of everything that can be played. */
export function useClipEntries(isPlaying: boolean, onCommand: ((command: ClipCommand) => void) | undefined) {
    const t = useTexts();
    if (!onCommand) return [];
    return [
        isPlaying
            ? { icon: 'stop', label: t('media.stop'), onSelect: () => onCommand('stop') }
            : { icon: 'play', label: t('media.play'), onSelect: () => onCommand('play') },
        { icon: 'restart', label: t('media.restart'), onSelect: () => onCommand('restart') },
    ] satisfies MenuEntry[];
}

interface ClipButtonsProps {
    isPlaying: boolean;
    time: ClipTime;
    onCommand(command: ClipCommand): void;
    /** Between the buttons and the time. */
    children?: ReactNode;
}

/** For the host. */
export function ClipButtons({ isPlaying, time, onCommand, children }: ClipButtonsProps) {
    const t = useTexts();
    return (
        <>
            {isPlaying ? (
                <IconButton icon="stop" label={t('media.stop')} onClick={() => onCommand('stop')} />
            ) : (
                <IconButton icon="play" label={t('media.play')} onClick={() => onCommand('play')} />
            )}
            <IconButton icon="restart" label={t('media.restart')} onClick={() => onCommand('restart')} />
            {children}
            <span className={styles.time}>
                {formatTime(time.position)} / {formatTime(time.duration)}
            </span>
        </>
    );
}

export function ClipProgress({ position, duration }: ClipTime) {
    const t = useTexts();
    return (
        <progress
            className={`${styles.progress} bm-clip-progress`}
            value={Math.min(position, duration)}
            max={duration || 1}
            aria-label={t('media.position')}
        />
    );
}

export function formatTime(seconds: number): string {
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
