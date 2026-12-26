import { useTexts } from '../i18n/texts.ts';
import { useVolume } from '../state/volume.ts';
import { Icon } from './Icon.tsx';
import styles from './VolumeSlider.module.css';

/** The volume of all videos and audios, only for the local user. All sliders show the same value. */
export function VolumeSlider() {
    const t = useTexts();
    const { volume, setVolume } = useVolume();
    return (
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
    );
}
