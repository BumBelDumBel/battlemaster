import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';
import { HandleFile, type WritableHandle } from '../files/BrowserFileAccess.ts';
import { browserLastBattles } from './browserLastBattles.ts';
import { readRecord, writeRecord } from './database.ts';

/** Only what is needed for the list. The database copies the values, but not the methods. */
class FakeHandle {
    readonly name: string;
    constructor(name: string) {
        this.name = name;
    }
    isSameEntry(other: FakeHandle) {
        return Promise.resolve(other.name === this.name);
    }
}
const fileOf = (name: string) => new HandleFile(new FakeHandle(name) as unknown as WritableHandle);
const names = async () => (await browserLastBattles.list()).map(({ name }) => name);

/** As an older version of the app has left it. */
async function createFirstVersion() {
    await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('battlemaster', 1);
        request.onupgradeneeded = () => {
            request.result.createObjectStore('battleFiles', { keyPath: 'fingerprint' });
            request.result.createObjectStore('backups', { keyPath: 'battleId' });
        };
        request.onsuccess = () => {
            request.result.close();
            resolve();
        };
        request.onerror = () => reject(new Error('The database could not be created'));
    });
}

it('works with the database of an older version', async () => {
    await createFirstVersion();
    await writeRecord('backups', { battleId: 'a', text: 'b' });
    expect(await readRecord('backups', 'a')).toMatchObject({ text: 'b' });
    expect(await names()).toEqual([]);
});

it('keeps the latest battles, and each file only once', async () => {
    let now = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => ++now);
    for (let i = 1; i <= 9; i++) await browserLastBattles.remember(`Battle ${i}`, fileOf(`${i}.battle`));
    expect(await names()).toEqual([9, 8, 7, 6, 5, 4, 3, 2].map((i) => `Battle ${i}`));

    await browserLastBattles.remember('Renamed', fileOf('5.battle'));
    expect(await names()).toEqual(['Renamed', ...[9, 8, 7, 6, 4, 3, 2].map((i) => `Battle ${i}`)]);

    const [first] = await browserLastBattles.list();
    expect(first).toMatchObject({ fileName: '5.battle' });
    await browserLastBattles.forget(first?.id ?? '');
    expect(await names()).not.toContain('Renamed');
    await expect(browserLastBattles.open(first?.id ?? '', 'read')).rejects.toMatchObject({ code: 'missing' });
});
