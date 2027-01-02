import type { z } from 'zod';

export type FileErrorCode =
    | 'notABattle'
    | 'missingFile'
    | 'notJson'
    | 'invalidField'
    | 'newerVersion'
    | 'olderVersion'
    | 'unknownGameType'
    | 'wrongBattle'
    | 'battleChanged'
    | 'alreadyFinished';

/** A file cannot be used. The message for the user is created from the code by the interface. */
export class FileFormatError extends Error {
    readonly code: FileErrorCode;
    readonly file: string;
    readonly field: string;

    constructor(code: FileErrorCode, file: string, field = '') {
        super(`${code} in ${file}${field && `: ${field}`}`);
        this.name = 'FileFormatError';
        this.code = code;
        this.file = file;
        this.field = field;
    }
}

export function parseJson(text: string, file: string): unknown {
    try {
        // Some editors put a byte order mark at the start of a file.
        return JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch {
        throw new FileFormatError('notJson', file);
    }
}

function describePath(path: readonly PropertyKey[]): string {
    return path.reduce<string>(
        (text, key) => (typeof key === 'number' ? `${text}[${key}]` : `${text}${text && '.'}${String(key)}`),
        '',
    );
}

export function checkStructure<T>(schema: z.ZodType<T>, data: unknown, file: string): T {
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    throw new FileFormatError('invalidField', file, describePath(result.error.issues[0]?.path ?? []));
}

/** Refuses files that were written by a newer version of the app. */
export function readFormatVersion(data: unknown, file: string, currentVersion: number): number {
    const version =
        typeof data === 'object' && data !== null && 'formatVersion' in data ? data.formatVersion : undefined;
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
        throw new FileFormatError('invalidField', file, 'formatVersion');
    }
    if (version > currentVersion) throw new FileFormatError('newerVersion', file);
    return version;
}

/** Converts data from one version of a format to the next one. */
export type Migration = (data: unknown) => unknown;

/** For versions that only differ in what is allowed. */
export function withFormatVersion(formatVersion: number): Migration {
    return (data) => ({ ...(data as object), formatVersion });
}

/**
 * Brings data up to the current version.
 *
 * @param migrations The first one converts from version 1 to 2, the second from 2 to 3, etc.
 */
export function migrate(data: unknown, fromVersion: number, migrations: readonly Migration[]): unknown {
    return migrations.slice(fromVersion - 1).reduce((current, migration) => migration(current), data);
}
