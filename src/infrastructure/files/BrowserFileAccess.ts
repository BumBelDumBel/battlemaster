import type { FileAccess, FileKind, PickedFile, WritableFile } from '@/application/ports/files.ts';
import { extensionsOf, MEDIA_KINDS } from '@/domain/media/mediaFormats.ts';

/** File System Access API, which only exists in Chromium browsers and is missing in the types. */
interface PickerOptions {
    id?: string;
    suggestedName?: string;
    multiple?: boolean;
    excludeAcceptAllOption?: boolean;
    types?: { description: string; accept: Record<string, string[]> }[];
}
export interface WritableHandle extends FileSystemFileHandle {
    requestPermission?(options: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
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
        case 'any':
            return [];
        default:
            return extensionsOf(kind).map((extension) => `.${extension}`);
    }
}

function pickerOptions(kind: FileKind): PickerOptions {
    if (kind === 'any') return { id: 'battlemaster-any' };
    const mimeTypes: Record<Exclude<FileKind, 'media' | 'any'>, string> = {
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
                accept: Object.fromEntries(
                    (kind === 'media' ? MEDIA_KINDS : [kind]).map((one) => [
                        mimeTypes[one],
                        extensionsFor(one),
                    ]),
                ),
            },
        ],
    };
}

function isCancelled(error: unknown): boolean {
    return error instanceof DOMException && error.name === 'AbortError';
}

export class HandleFile implements WritableFile {
    readonly name: string;
    readonly handle: WritableHandle;

    constructor(handle: WritableHandle) {
        this.handle = handle;
        this.name = handle.name;
    }

    async requestAccess(): Promise<void> {
        const permission = await this.handle.requestPermission?.({ mode: 'readwrite' });
        if (permission === 'denied') throw new Error('The user does not allow writing the file');
    }

    async write(content: Blob | string): Promise<void> {
        // Files that were only opened need the permission of the user before the first change.
        await this.requestAccess();
        const stream = await this.handle.createWritable();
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
function openWithInput(kind: FileKind, multiple: boolean): Promise<PickedFile[]> {
    return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.multiple = multiple;
        input.accept = extensionsFor(kind).join(',');
        // As a part of the page, it cannot be cleaned up by the browser while the dialog is open.
        input.hidden = true;
        document.body.append(input);
        const finish = (picked: PickedFile[]) => {
            input.remove();
            resolve(picked);
        };
        input.addEventListener('change', () => {
            const files = [...(input.files ?? [])];
            finish(files.map((file) => ({ name: file.name, content: file, writable: null })));
        });
        input.addEventListener('cancel', () => finish([]));
        input.click();
    });
}

async function pick(kind: FileKind, multiple: boolean): Promise<PickedFile[]> {
    if (!pickers().showOpenFilePicker) return openWithInput(kind, multiple);
    try {
        const handles = (await pickers().showOpenFilePicker?.({ ...pickerOptions(kind), multiple })) ?? [];
        return await Promise.all(
            handles.map(async (handle) => ({
                name: handle.name,
                content: await handle.getFile(),
                writable: new HandleFile(handle),
            })),
        );
    } catch (error) {
        if (isCancelled(error)) return [];
        throw error;
    }
}

export const browserFileAccess: FileAccess = {
    get canWrite() {
        return typeof pickers().showSaveFilePicker === 'function';
    },

    open: async (kind) => (await pick(kind, false))[0] ?? null,
    openMany: (kind) => pick(kind, true),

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
