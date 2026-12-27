import type { AcceptedMedia, MediaKind } from '@/domain/media/mediaFormats.ts';

/** A file on the computer of the user that can be written again and again. */
export interface WritableFile {
    readonly name: string;
    /**
     * Asks the user for the permission to write, if that is still necessary. Fails if it is not given. Has to be
     * called right after a click, so it comes before anything that takes long.
     */
    requestAccess(): Promise<void>;
    write(content: Blob | string): Promise<void>;
}

export interface NamedFile {
    readonly name: string;
    readonly content: Blob;
}

export interface PickedFile extends NamedFile {
    /** Only available if the browser allows writing into the chosen file. */
    readonly writable: WritableFile | null;
}

/** `any` does not limit the choice. */
export type FileKind = 'battle' | 'progress' | 'skin' | 'any' | AcceptedMedia;

export interface FileAccess {
    /** Whether files can be written repeatedly. Otherwise, everything has to be downloaded. */
    readonly canWrite: boolean;
    /** Returns null if the user cancels. */
    open(kind: FileKind): Promise<PickedFile | null>;
    /** Returns nothing if the user cancels. */
    openMany(kind: FileKind): Promise<PickedFile[]>;
    /** Returns null if the user cancels. Has to be called right after a click. */
    chooseTarget(kind: FileKind, suggestedName: string): Promise<WritableFile | null>;
    download(name: string, content: Blob): void;
}

export interface MediaProbe {
    canPlay(kind: MediaKind, content: Blob): Promise<boolean>;
}
