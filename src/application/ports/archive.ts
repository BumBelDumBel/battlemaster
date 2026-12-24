/** An opened zip file. Single files are only read when they are needed. */
export interface Archive {
    /** Identifies the exact content, see docs/spec/file-formats.md. */
    readonly fingerprint: string;
    has(path: string): boolean;
    readText(path: string): Promise<string>;
    readBlob(path: string, mimeType: string): Promise<Blob>;
}

export interface ArchiveEntry {
    path: string;
    content: Blob | string;
}

export interface ArchiveFormat {
    /** Fails with a FileFormatError if it is not a zip file. */
    open(file: Blob, fileName: string): Promise<Archive>;
    pack(entries: readonly ArchiveEntry[]): Promise<Blob>;
}
