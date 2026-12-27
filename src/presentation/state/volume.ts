import { create } from 'zustand';

/** `volume` is the one of videos and audios. The others have no function yet. */
export const VOLUMES = ['soundEffectsVolume', 'typingSoundsVolume', 'volume'] as const;
export type VolumeName = (typeof VOLUMES)[number];

/** From 0 to 1. Only for the local user. */
interface VolumeState extends Record<VolumeName, number> {
    setVolume(volume: number, name?: VolumeName): void;
}

export const useVolume = create<VolumeState>()((set) => ({
    volume: 0.7,
    soundEffectsVolume: 0.7,
    typingSoundsVolume: 0.7,
    setVolume: (volume, name = 'volume') => set({ [name]: volume }),
}));

/** 80 dB below the full volume, so nobody can hear it. */
const INAUDIBLE = 0.0001;

/**
 * Sets the volume of a video or audio. It never becomes exactly 0, because browsers (above all Firefox)
 * then turn off the sound output. Turning it on again takes a moment, during which the clip stands still,
 * so it would fall further behind the other players with every change.
 */
export function applyVolume(media: HTMLMediaElement, volume: number): void {
    media.volume = Math.max(volume, INAUDIBLE);
}
