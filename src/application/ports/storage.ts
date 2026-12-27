import type { Progress } from '@/domain/files/progressFile.ts';

/** Small values that are remembered in the browser. */
export interface Preferences {
    readonly username: string | null;
    /** Only as long as the battle is not over. */
    readonly lastJoinCode: string | null;
    /** Of videos and audios, from 0 to 1 like the others. */
    readonly volume: number;
    readonly soundEffectsVolume: number;
    readonly typingSoundsVolume: number;
    /** By this secret id, the host recognizes a returning player. */
    readonly playerId: string;
    /** Null forgets a value. */
    remember(changes: {
        username?: string;
        lastJoinCode?: string | null;
        volume?: number;
        soundEffectsVolume?: number;
        typingSoundsVolume?: number;
    }): void;
}

/** Keeps .battle files, so that they do not have to be chosen again after a reload. */
export interface BattleFileStore {
    /** Returns the stored copy, which stays readable even if the original is changed or deleted. */
    keep(fingerprint: string, file: Blob): Promise<Blob>;
    find(fingerprint: string): Promise<Blob | null>;
}

/** Copies of the progress files of the host. */
export interface BackupStore {
    save(progress: Progress): Promise<void>;
    /** The text of the backup is not checked, as it might be from an older version of the app. */
    find(battleId: string): Promise<string | null>;
}
