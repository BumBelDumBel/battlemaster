import { useTexts } from '../i18n/texts.ts';
import { useVolume } from '../state/volume.ts';
import { Icon } from './Icon.tsx';
import styles from './VolumeSlider.module.css';

interface VolumeSliderProps {
    label: string;
    /** From 0 to 1. */
    volume: number;
    onChange(volume: number): void;
}

export function VolumeSlider({ label, volume, onChange }: VolumeSliderProps) {
    return (
        <label className={`${styles.volume} bm-volume`}>
            <Icon name={volume === 0 ? 'muted' : 'volume'} />
            <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                aria-label={label}
                onChange={(event) => onChange(Number(event.target.value))}
            />
        </label>
    );
}

/** The volume of all videos and audios. All of these sliders show the same value, also the one in the settings. */
export function ClipVolumeSlider() {
    const t = useTexts();
    const { volume, setVolume } = useVolume();
    return <VolumeSlider label={t('media.volume')} volume={volume} onChange={setVolume} />;
}
