import type { ReactNode } from 'react';
import { useTexts } from '../i18n/texts.ts';
import { Icon } from './Icon.tsx';
import { SettingsButton } from './SettingsButton.tsx';
import styles from './TopBar.module.css';

interface TopBarProps {
    title: string;
    onBack?: () => void;
    /** Only shows the bar while the mouse is at the upper edge of the screen, or a part of it has the focus. */
    autoHide?: boolean;
    /** Shown between title and settings. */
    children?: ReactNode;
}

export function TopBar({ title, onBack, autoHide = false, children }: TopBarProps) {
    const t = useTexts();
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
                <SettingsButton releasesFocus={autoHide} />
            </div>
        </header>
    );
    return autoHide ? <div className={styles.edge}>{bar}</div> : bar;
}
