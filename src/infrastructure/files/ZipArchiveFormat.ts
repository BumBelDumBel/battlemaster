import {
    BlobReader,
    BlobWriter,
    TextReader,
    TextWriter,
    ZipReader,
    ZipWriter,
    configure,
    type FileEntry,
} from '@zip.js/zip.js/index-native.js';
import type { Archive, ArchiveEntry, ArchiveFormat } from '@/application/ports/archive.ts';
import { FileFormatError } from '@/domain/files/fileFormat.ts';
import { isSupportedMedia } from '@/domain/media/mediaFormats.ts';

// Workers would have to be created from generated code, which the Content Security Policy forbids.
configure({ useWebWorkers: false });

const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const LOCAL_HEADER_LENGTH = 30;

/** SHA-256 of the sorted list of all files, each with path, uncompressed size and CRC-32. */
async function fingerprintOf(entries: readonly FileEntry[]): Promise<string> {
    const lines = entries
        .map(({ filename, uncompressedSize, crc32 }) => {
            const checksum = (crc32 ?? 0).toString(16).padStart(8, '0');
            return `${filename}\t${uncompressedSize}\t${checksum}\n`;
        })
        .sort();
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(lines.join('')));
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Files that are stored without compression are just a part of the zip file. Using this part directly
 * means that even huge videos are available at once, without being loaded into memory.
 */
async function sliceStored(file: Blob, entry: FileEntry, mimeType: string): Promise<Blob | null> {
    if (entry.compressionMethod !== 0 || entry.encrypted) return null;
    const header = new DataView(
        await file.slice(entry.offset, entry.offset + LOCAL_HEADER_LENGTH).arrayBuffer(),
    );
    if (header.byteLength < LOCAL_HEADER_LENGTH || header.getUint32(0, true) !== LOCAL_HEADER_SIGNATURE) {
        return null;
    }
    const start =
        entry.offset + LOCAL_HEADER_LENGTH + header.getUint16(26, true) + header.getUint16(28, true);
    return file.slice(start, start + entry.uncompressedSize, mimeType);
}

class ZipArchive implements Archive {
    readonly fingerprint: string;
    readonly #file: Blob;
    readonly #entries: ReadonlyMap<string, FileEntry>;

    constructor(file: Blob, entries: readonly FileEntry[], fingerprint: string) {
        this.#file = file;
        this.#entries = new Map(entries.map((entry) => [entry.filename, entry]));
        this.fingerprint = fingerprint;
    }

    has(path: string): boolean {
        return this.#entries.has(path);
    }

    #find(path: string): FileEntry {
        const entry = this.#entries.get(path);
        if (!entry) throw new FileFormatError('missingFile', path);
        return entry;
    }

    readText(path: string): Promise<string> {
        return this.#find(path).getData(new TextWriter());
    }

    async readBlob(path: string, mimeType: string): Promise<Blob> {
        const entry = this.#find(path);
        const slice = await sliceStored(this.#file, entry, mimeType);
        return slice ?? (await entry.getData(new BlobWriter(mimeType)));
    }
}

function isCompressedAlready(path: string): boolean {
    return (['image', 'video', 'audio'] as const).some((kind) => isSupportedMedia(kind, path));
}

export const zipArchiveFormat: ArchiveFormat = {
    async open(file: Blob, fileName: string): Promise<Archive> {
        const reader = new ZipReader(new BlobReader(file));
        try {
            const entries = await reader.getEntries();
            const files = entries.filter((entry): entry is FileEntry => !entry.directory);
            return new ZipArchive(file, files, await fingerprintOf(files));
        } catch (error) {
            throw new FileFormatError('notABattle', fileName, String(error));
        } finally {
            await reader.close();
        }
    },

    async pack(entries: readonly ArchiveEntry[]): Promise<Blob> {
        const writer = new ZipWriter(new BlobWriter('application/zip'));
        for (const { path, content } of entries) {
            const reader = typeof content === 'string' ? new TextReader(content) : new BlobReader(content);
            await writer.add(path, reader, isCompressedAlready(path) ? { level: 0 } : {});
        }
        return writer.close();
    },
};
