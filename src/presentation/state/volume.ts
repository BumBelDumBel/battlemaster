import { create } from 'zustand';

interface VolumeState {
    /** From 0 to 1. Only for the local user. */
    volume: number;
    setVolume(volume: number): void;
}

export const useVolume = create<VolumeState>()((set) => ({
    volume: 0.7,
    setVolume: (volume) => set({ volume }),
}));
