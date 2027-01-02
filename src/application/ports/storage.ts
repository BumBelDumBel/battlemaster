import type { Progress } from '@/domain/files/progressFile.ts';
import type { PickedFile, WritableFile } from './files.ts';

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

export interface LastBattle {
    id: string;
    /** Of the battle, when it was used the last time. */
    name: string;
    fileName: string;
    lastUsed: number;
}

/** `missing` if the file was moved or deleted, `denied` if the user did not allow to use it again. */
export class LastBattleError extends Error {
    readonly code: 'missing' | 'denied';

    constructor(code: LastBattleError['code']) {
        super(`The last battle could not be opened: ${code}`);
        this.code = code;
    }
}

/** Where the .battle files are that were used recently. The files themselves are not copied. */
export interface LastBattles {
    /** Not every browser can remember files. */
    readonly isSupported: boolean;
    /** The latest first. */
    list(): Promise<LastBattle[]>;
    remember(name: string, file: WritableFile): Promise<void>;
    /** Has to be called right after a click, as the browser may ask the user. Can fail with a LastBattleError. */
    open(id: string, mode: 'read' | 'readwrite'): Promise<PickedFile>;
    /** Only removes it from the list. */
    forget(id: string): Promise<void>;
}

/** Copies of the progress files of the host. */
export interface BackupStore {
    save(progress: Progress): Promise<void>;
    /** The text of the backup is not checked, as it might be from an older version of the app. */
    find(battleId: string): Promise<string | null>;
}
