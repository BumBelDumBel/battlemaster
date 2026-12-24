import type { FileAccess, FileKind, PickedFile, WritableFile } from '@/application/ports/files.ts';
import { extensionsOf } from '@/domain/media/mediaFormats.ts';

/** File System Access API, which only exists in Chromium browsers and is missing in the types. */
interface PickerOptions {
    id?: string;
    suggestedName?: string;
    excludeAcceptAllOption?: boolean;
    types?: { description: string; accept: Record<string, string[]> }[];
}
interface WritableHandle extends FileSystemFileHandle {
    requestPermission?(options: { mode: 'readwrite' }): Promise<PermissionState>;
}
interface PickerWindow {
    showOpenFilePicker?(options: PickerOptions): Promise<WritableHandle[]>;
    showSaveFilePicker?(options: PickerOptions): Promise<WritableHandle>;
}

const pickers = () => window as unknown as PickerWindow;

function extensionsFor(kind: FileKind): string[] {
    switch (kind) {
        case 'battle':
            return ['.battle'];
        case 'progress':
            return ['.bpg'];
        case 'skin':
            return ['.css'];
        default:
            return extensionsOf(kind).map((extension) => `.${extension}`);
    }
}

function pickerOptions(kind: FileKind): PickerOptions {
    const mimeTypes: Record<FileKind, string> = {
        battle: 'application/x-battlemaster-battle',
        progress: 'application/x-battlemaster-progress',
        skin: 'text/css',
        image: 'image/*',
        video: 'video/*',
        audio: 'audio/*',
    };
    return {
        id: `battlemaster-${kind}`,
        types: [
            {
                description: extensionsFor(kind).join(', '),
                accept: { [mimeTypes[kind]]: extensionsFor(kind) },
            },
        ],
    };
}

function isCancelled(error: unknown): boolean {
    return error instanceof DOMException && error.name === 'AbortError';
}

class HandleFile implements WritableFile {
    readonly name: string;
    readonly #handle: WritableHandle;

    constructor(handle: WritableHandle) {
        this.#handle = handle;
        this.name = handle.name;
    }

    async requestAccess(): Promise<void> {
        const permission = await this.#handle.requestPermission?.({ mode: 'readwrite' });
        if (permission === 'denied') throw new Error('The user does not allow writing the file');
    }

    async write(content: Blob | string): Promise<void> {
        // Files that were only opened need the permission of the user before the first change.
        await this.requestAccess();
        const stream = await this.#handle.createWritable();
        try {
            await stream.write(content);
            await stream.close();
        } catch (error) {
            // Without this, the file would stay locked.
            await stream.abort().catch(() => undefined);
            throw error;
        }
    }
}

/** For browsers without the File System Access API. */
function openWithInput(kind: FileKind): Promise<PickedFile | null> {
    return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = extensionsFor(kind).join(',');
        // As a part of the page, it cannot be cleaned up by the browser while the dialog is open.
        input.hidden = true;
        document.body.append(input);
        const finish = (picked: PickedFile | null) => {
            input.remove();
            resolve(picked);
        };
        input.addEventListener('change', () => {
            const file = input.files?.[0];
            finish(file ? { name: file.name, content: file, writable: null } : null);
        });
        input.addEventListener('cancel', () => finish(null));
        input.click();
    });
}

export const browserFileAccess: FileAccess = {
    get canWrite() {
        return typeof pickers().showSaveFilePicker === 'function';
    },

    async open(kind) {
        if (!pickers().showOpenFilePicker) return openWithInput(kind);
        try {
            const [handle] = (await pickers().showOpenFilePicker?.(pickerOptions(kind))) ?? [];
            if (!handle) return null;
            return { name: handle.name, content: await handle.getFile(), writable: new HandleFile(handle) };
        } catch (error) {
            if (isCancelled(error)) return null;
            throw error;
        }
    },

    async chooseTarget(kind, suggestedName) {
        try {
            const handle = await pickers().showSaveFilePicker?.({ ...pickerOptions(kind), suggestedName });
            return handle ? new HandleFile(handle) : null;
        } catch (error) {
            if (isCancelled(error)) return null;
            throw error;
        }
    },

    download(name, content) {
        const url = URL.createObjectURL(content);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        // The browser needs the address until the download has started.
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
};
