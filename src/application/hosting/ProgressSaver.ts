import type { Progress } from '@/domain/files/progressFile.ts';
import type { WritableFile } from '../ports/files.ts';
import type { BackupStore } from '../ports/storage.ts';
import type { Logger } from '../ports/system.ts';

export type SaveResult = 'none' | 'saved' | 'failed';

export interface SaveStatus {
    file: SaveResult;
    backup: SaveResult;
}

export function serializeProgress(progress: Progress): string {
    return JSON.stringify(progress, null, 4);
}

/**
 * Writes the progress into the file chosen by the host, and into the backup of the browser.
 * If there is something new while writing, only the latest progress is written afterwards.
 */
export class ProgressSaver {
    readonly #file: WritableFile | null;
    readonly #backups: BackupStore;
    readonly #logger: Logger;
    readonly #onStatus: (status: SaveStatus) => void;
    #latest: Progress | null = null;
    #waiting: Progress | null = null;
    #running = false;

    constructor(
        file: WritableFile | null,
        backups: BackupStore,
        logger: Logger,
        onStatus: (status: SaveStatus) => void,
    ) {
        this.#file = file;
        this.#backups = backups;
        this.#logger = logger;
        this.#onStatus = onStatus;
    }

    get latest(): Progress | null {
        return this.#latest;
    }

    save(progress: Progress): void {
        this.#latest = progress;
        this.#waiting = progress;
        if (!this.#running) void this.#run();
    }

    async #run(): Promise<void> {
        this.#running = true;
        while (this.#waiting) {
            const progress = this.#waiting;
            this.#waiting = null;
            const [backup, file] = await Promise.all([
                this.#attempt('backup', () => this.#backups.save(progress)),
                this.#file ? this.#writeFile(this.#file, progress) : ('none' as const),
            ]);
            this.#onStatus({ file, backup });
        }
        this.#running = false;
    }

    #writeFile(file: WritableFile, progress: Progress): Promise<SaveResult> {
        return this.#attempt('file', () => file.write(serializeProgress(progress)));
    }

    async #attempt(target: string, write: () => Promise<void>): Promise<SaveResult> {
        try {
            await write();
            return 'saved';
        } catch (error) {
            this.#logger.error(`Saving the progress failed (${target})`, error);
            return 'failed';
        }
    }
}
