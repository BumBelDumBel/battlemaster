import type { MediaKind } from '@/domain/media/mediaFormats.ts';

/** A file on the computer of the user that can be written again and again. */
export interface WritableFile {
    readonly name: string;
    write(content: Blob | string): Promise<void>;
}

export interface PickedFile {
    readonly name: string;
    readonly content: Blob;
    /** Only available if the browser allows writing into the chosen file. */
    readonly writable: WritableFile | null;
}

export type FileKind = 'battle' | 'progress' | 'skin' | MediaKind;

export interface FileAccess {
    /** Whether files can be written repeatedly. Otherwise, everything has to be downloaded. */
    readonly canWrite: boolean;
    /** Returns null if the user cancels. */
    open(kind: FileKind): Promise<PickedFile | null>;
    /** Returns null if the user cancels. Has to be called right after a click. */
    chooseTarget(kind: FileKind, suggestedName: string): Promise<WritableFile | null>;
    download(name: string, content: Blob): void;
}

export interface MediaProbe {
    canPlay(kind: MediaKind, content: Blob): Promise<boolean>;
}
