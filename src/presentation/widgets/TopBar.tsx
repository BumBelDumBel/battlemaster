import type { ReactNode } from 'react';
import { useTexts } from '../i18n/texts.ts';
import { useVolume } from '../state/volume.ts';
import { IconButton } from './Button.tsx';
import { Icon } from './Icon.tsx';
import styles from './TopBar.module.css';

interface TopBarProps {
    title: string;
    onBack?: () => void;
    /** Only shows the bar while the mouse is at the upper edge of the screen, or a part of it has the focus. */
    autoHide?: boolean;
    /** Shown between title and volume. */
    children?: ReactNode;
}

export function TopBar({ title, onBack, autoHide = false, children }: TopBarProps) {
    const t = useTexts();
    const { volume, setVolume } = useVolume();
    const bar = (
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
    return autoHide ? <div className={styles.edge}>{bar}</div> : bar;
}
