/** Packs examples/example-battle into examples/example.battle, which is just a zip file. */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BlobReader, BlobWriter, configure, ZipWriter } from '@zip.js/zip.js/index-native.js';

const COMPRESSED = /\.(png|jpe?g|webp|gif|mp4|webm|mp3|ogg|wav|svg)$/i;
/** The same date for all files, so that the result only changes if the content does. */
const DATE = new Date('2026-12-24T12:00:00Z');

const examples = fileURLToPath(new URL('../examples/', import.meta.url));
const source = join(examples, 'example-battle');
const target = join(examples, 'example.battle');

configure({ useWebWorkers: false });
const writer = new ZipWriter(new BlobWriter('application/zip'));
const entries = await readdir(source, { recursive: true, withFileTypes: true });
const files = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
for (const file of files.sort()) {
    const path = relative(source, file).split(sep).join('/');
    const content = new Blob([await readFile(file)]);
    await writer.add(path, new BlobReader(content), {
        lastModDate: DATE,
        ...(COMPRESSED.test(path) && { level: 0 }),
    });
}
await writeFile(target, Buffer.from(await (await writer.close()).arrayBuffer()));
console.log(`Wrote ${files.length} files to ${relative(process.cwd(), target)}`);
