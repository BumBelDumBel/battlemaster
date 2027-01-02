const DATABASE = 'battlemaster';
const VERSION = 2;

export type StoreName = 'battleFiles' | 'backups' | 'lastBattles';

function toPromise<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
    });
}

let connection: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
    connection ??= new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DATABASE, VERSION);
        request.onupgradeneeded = () => {
            // Nothing in here is needed for long, so older versions are not converted.
            for (const name of request.result.objectStoreNames) request.result.deleteObjectStore(name);
            request.result.createObjectStore('battleFiles', { keyPath: 'fingerprint' });
            request.result.createObjectStore('backups', { keyPath: 'battleId' });
            request.result.createObjectStore('lastBattles', { keyPath: 'id' });
        };
        request.onsuccess = () => {
            // Lets a newer version of the app in another tab change the database.
            request.result.onversionchange = () => {
                request.result.close();
                connection = null;
            };
            resolve(request.result);
        };
        request.onerror = () => {
            connection = null;
            reject(request.error ?? new Error('IndexedDB is not available'));
        };
    });
    return connection;
}

async function objectStore(name: StoreName, mode: IDBTransactionMode): Promise<IDBObjectStore> {
    return (await openDatabase()).transaction(name, mode).objectStore(name);
}

export async function readRecord(name: StoreName, key: string): Promise<unknown> {
    return toPromise((await objectStore(name, 'readonly')).get(key) as IDBRequest<unknown>);
}

export async function readAllRecords(name: StoreName): Promise<unknown[]> {
    return toPromise((await objectStore(name, 'readonly')).getAll() as IDBRequest<unknown[]>);
}

export async function writeRecord(name: StoreName, record: object): Promise<void> {
    const store = await objectStore(name, 'readwrite');
    await new Promise<void>((resolve, reject) => {
        // Only the end of the transaction guarantees that there was enough space.
        store.transaction.oncomplete = () => resolve();
        store.transaction.onabort = () =>
            reject(store.transaction.error ?? new Error('IndexedDB transaction failed'));
        store.put(record);
    });
}

export async function deleteRecord(name: StoreName, key: string): Promise<void> {
    await toPromise((await objectStore(name, 'readwrite')).delete(key));
}
