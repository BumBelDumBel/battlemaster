/**
 * Fails if the version was not raised since the given commit. Every pull request, and every push to main,
 * has to raise it once.
 */
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const base = process.argv[2];
if (!base) throw new Error('Usage: node scripts/check-version.mjs <commit>');

const readCurrent = async (name) =>
    JSON.parse(await readFile(new URL(`../${name}`, import.meta.url), 'utf8')).version;
const current = await readCurrent('package.json');
const locked = await readCurrent('package-lock.json');
const previous = JSON.parse(
    execFileSync('git', ['show', `${base}:package.json`], { encoding: 'utf8' }),
).version;

const numbersOf = (version) => version.split('.').map(Number);
const [a, b] = [numbersOf(current), numbersOf(previous)];
const changed = a.findIndex((number, index) => number !== b[index]);

if (locked !== current) {
    console.error(`package.json has version ${current}, but package-lock.json has ${locked}.`);
    process.exitCode = 1;
} else if (changed < 0 || a[changed] < b[changed]) {
    console.error(
        `The version is ${current}, and was ${previous} before. Raise it with "npm run raise-version".`,
    );
    process.exitCode = 1;
} else {
    console.log(`The version was raised from ${previous} to ${current}.`);
}
