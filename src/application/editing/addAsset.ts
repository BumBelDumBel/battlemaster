import type { Assets } from './draft.ts';

const FORBIDDEN_CHARACTERS = /[\\/:*?"<>|\p{Cc}]/gu;

async function isSameContent(a: Blob, b: Blob): Promise<boolean> {
    if (a.size !== b.size) return false;
    const [bytesA, bytesB] = await Promise.all([a.bytes(), b.bytes()]);
    return bytesA.every((byte, index) => byte === bytesB[index]);
}

function* possibleNames(fileName: string): Generator<string> {
    const name = fileName.normalize('NFC').replace(FORBIDDEN_CHARACTERS, '_').replace(/^\.+/, '_');
    yield name;
    const [, stem = name, extension = ''] = /^(.*?)(\.[^.]*)?$/.exec(name) ?? [];
    for (let number = 2; ; number++) yield `${stem}-${number}${extension}`;
}

/**
 * Finds the name under which a file is stored. If there is already a different file with the same
 * name, the new one is renamed. Upper and lower case do not make a difference, so that the .battle
 * file can also be unpacked on Windows and macOS.
 */
export async function findAssetName(assets: Assets, fileName: string, content: Blob): Promise<string> {
    const existing = new Map([...assets.keys()].map((name) => [name.toLowerCase(), name]));
    for (const name of possibleNames(fileName)) {
        const existingName = existing.get(name.toLowerCase());
        const existingContent = existingName === undefined ? undefined : assets.get(existingName);
        if (existingName === undefined || !existingContent) return name;
        if (await isSameContent(existingContent, content)) return existingName;
    }
    return fileName;
}
