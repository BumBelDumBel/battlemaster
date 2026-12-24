import type { BackupStore, BattleFileStore } from '@/application/ports/storage.ts';
import { deleteRecord, readAllRecords, readRecord, writeRecord } from './database.ts';

/** Older files are deleted, as .battle files can be large. */
const MAX_BATTLE_FILES = 3;

interface BattleFileRecord {
    fingerprint: string;
    file: Blob;
    lastUsed: number;
}

async function findBattleFile(fingerprint: string): Promise<Blob | null> {
    const record = (await readRecord('battleFiles', fingerprint)) as BattleFileRecord | undefined;
    return record?.file ?? null;
}

async function deleteOldBattleFiles(): Promise<void> {
    const records = (await readAllRecords('battleFiles')) as BattleFileRecord[];
    const old = records.sort((a, b) => b.lastUsed - a.lastUsed).slice(MAX_BATTLE_FILES);
    await Promise.all(old.map(({ fingerprint }) => deleteRecord('battleFiles', fingerprint)));
}

export const browserBattleFileStore: BattleFileStore = {
    async keep(fingerprint, file) {
        const record: BattleFileRecord = { fingerprint, file, lastUsed: Date.now() };
        await writeRecord('battleFiles', record);
        await deleteOldBattleFiles();
        const copy = await findBattleFile(fingerprint);
        if (!copy) throw new Error('The stored battle file is missing');
        return copy;
    },
    find: findBattleFile,
};

/** Finds out whether something can really be stored, and leaves nothing behind. */
export async function checkStorage(): Promise<boolean> {
    const battleId = 'storage-check';
    try {
        await writeRecord('backups', { battleId, text: battleId } satisfies BackupRecord);
        const record = await readRecord('backups', battleId);
        await deleteRecord('backups', battleId);
        return record !== undefined;
    } catch {
        return false;
    }
}

interface BackupRecord {
    battleId: string;
    text: string;
}

export const browserBackupStore: BackupStore = {
    async save(progress) {
        const record: BackupRecord = { battleId: progress.battleId, text: JSON.stringify(progress) };
        await writeRecord('backups', record);
    },
    async find(battleId) {
        const record = (await readRecord('backups', battleId)) as BackupRecord | undefined;
        return record?.text ?? null;
    },
};
