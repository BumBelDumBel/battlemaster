import { useId, useRef } from 'react';
import { useTexts } from '../i18n/texts.ts';
import { useVolume, VOLUMES } from '../state/volume.ts';
import { IconButton } from './Button.tsx';
import styles from './SettingsButton.module.css';
import { VolumeSlider } from './VolumeSlider.tsx';

interface SettingsButtonProps {
    /** Gives up the focus after closing. Otherwise, it would keep the hidden bar open after pressing Escape. */
    releasesFocus: boolean;
}

/** Opens the settings of the local user below the button. The browser closes them on a click elsewhere. */
export function SettingsButton({ releasesFocus }: SettingsButtonProps) {
    const button = useRef<HTMLButtonElement>(null);
    const t = useTexts();
    const id = useId();
    const titleId = useId();
    const { setVolume, ...volumes } = useVolume();
    return (
        <>
            <IconButton icon="settings" label={t('topBar.settings')} popoverTarget={id} ref={button} />
            <div
                id={id}
                popover="auto"
                onToggle={(event) => {
                    if (releasesFocus && event.newState === 'closed') button.current?.blur();
                }}
                role="dialog"
                aria-labelledby={titleId}
                className={`${styles.settings} bm-settings`}
            >
                <h2 id={titleId} className={styles.title}>
                    {t('topBar.settings')}
                </h2>
                {VOLUMES.map((name) => (
                    <div key={name} className={styles.row}>
                        <span>{t(`settings.${name}`)}</span>
                        <VolumeSlider
                            label={t(`settings.${name}`)}
                            volume={volumes[name]}
                            onChange={(volume) => setVolume(volume, name)}
                        />
                    </div>
                ))}
            </div>
        </>
    );
}
