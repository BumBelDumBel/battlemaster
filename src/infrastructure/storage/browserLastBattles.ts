import type { PickedFile } from '@/application/ports/files.ts';
import { LastBattleError, type LastBattles } from '@/application/ports/storage.ts';
import { browserFileAccess, HandleFile, type WritableHandle } from '../files/BrowserFileAccess.ts';
import { deleteRecord, readAllRecords, readRecord, writeRecord } from './database.ts';

const MAX_LAST_BATTLES = 8;

interface LastBattleRecord {
    id: string;
    name: string;
    lastUsed: number;
    /** Browsers can store the access to a file, but may ask for the permission again. */
    handle: WritableHandle;
}

/** The latest first. */
async function readRecords(): Promise<LastBattleRecord[]> {
    const records = (await readAllRecords('lastBattles')) as LastBattleRecord[];
    return records.sort((a, b) => b.lastUsed - a.lastUsed);
}

async function readFile(handle: WritableHandle): Promise<File> {
    try {
        return await handle.getFile();
    } catch (error) {
        const isMissing = error instanceof DOMException && error.name === 'NotFoundError';
        throw isMissing ? new LastBattleError('missing') : error;
    }
}

export const browserLastBattles: LastBattles = {
    get isSupported() {
        return browserFileAccess.canWrite;
    },

    async list() {
        const records = await readRecords();
        return records.map(({ id, name, lastUsed, handle }) => ({
            id,
            name,
            fileName: handle.name,
            lastUsed,
        }));
    },

    async remember(name, file) {
        if (!(file instanceof HandleFile)) return;
        const { handle } = file;
        const records = await readRecords();
        const areSame = await Promise.all(records.map((record) => handle.isSameEntry(record.handle)));
        const known = records.filter((_, index) => areSame[index]);
        const others = records.filter((_, index) => !areSame[index]);
        const record: LastBattleRecord = {
            id: known[0]?.id ?? crypto.randomUUID(),
            name,
            lastUsed: Date.now(),
            handle,
        };
        await writeRecord('lastBattles', record);
        const old = [...known.slice(1), ...others.slice(MAX_LAST_BATTLES - 1)];
        await Promise.all(old.map(({ id }) => deleteRecord('lastBattles', id)));
    },

    async open(id, mode): Promise<PickedFile> {
        const record = (await readRecord('lastBattles', id)) as LastBattleRecord | undefined;
        // It was removed in another tab.
        if (!record) throw new LastBattleError('missing');
        const { handle } = record;
        const permission = (await handle.requestPermission?.({ mode })) ?? 'granted';
        if (permission !== 'granted') throw new LastBattleError('denied');
        return { name: handle.name, content: await readFile(handle), writable: new HandleFile(handle) };
    },

    forget: (id) => deleteRecord('lastBattles', id),
};
