import type { ReactNode } from 'react';
import { useTexts } from '../i18n/texts.ts';
import { useVolume } from '../state/volume.ts';
import { IconButton } from './Button.tsx';
import { Icon } from './Icon.tsx';
import styles from './TopBar.module.css';

interface TopBarProps {
    title: string;
    onBack?: () => void;
    /** Milliseconds to the host. Undefined if there is no ping to show. */
    ping?: number | null | undefined;
    /** Shown between title and volume. */
    children?: ReactNode;
}

export function TopBar({ title, onBack, ping, children }: TopBarProps) {
    const t = useTexts();
    const { volume, setVolume } = useVolume();
    return (
        <header className={`${styles.bar} bm-top-bar`}>
            {onBack && (
                <button type="button" className={`${styles.back} bm-back-button`} onClick={onBack}>
                    <Icon name="back" />
                    {t('topBar.back')}
                </button>
            )}
            <h1 className={`${styles.title} bm-top-bar-title`}>{title}</h1>
            <div className={styles.extra}>
                {children}
                {ping !== undefined && (
                    <span className={`${styles.ping} bm-ping`} title={t('topBar.pingExplained')}>
                        {ping === null ? t('topBar.noPing') : t('topBar.ping', { ping })}
                    </span>
                )}
                <label className={`${styles.volume} bm-volume`}>
                    <Icon name={volume === 0 ? 'muted' : 'volume'} />
                    <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={volume}
                        aria-label={t('topBar.volume')}
                        onChange={(event) => setVolume(Number(event.target.value))}
                    />
                </label>
                {/* Has no function yet, see "Out-of-scope" in SPEC.md. */}
                <IconButton icon="settings" label={t('topBar.settings')} />
            </div>
        </header>
    );
}
