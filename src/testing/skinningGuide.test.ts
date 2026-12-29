/// <reference types="node" />
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const guide = readFileSync('docs/skinning.md', 'utf8');
const variables = [
    ...readFileSync('src/presentation/styles/variables.css', 'utf8').matchAll(/--bm-[\w-]+(?=:)/g),
];
const classes = globSync('src/**/*.{ts,tsx}', { exclude: (name) => /\.test\.tsx?$/.test(name) }).flatMap(
    // Variables start with two hyphens.
    (file) => [...readFileSync(file, 'utf8').matchAll(/(?<![\w-])bm-[a-z-]+/g)],
);

/** Skins rely on these names, so none may be added, renamed or removed without updating the guide. */
describe('docs/skinning.md', () => {
    it('lists all variables', () => {
        const names = variables.map(([name]) => name).filter((name) => !/avatar-[2-7]$/.test(name));
        expect(names.length).toBeGreaterThan(40);
        expect(names.filter((name) => !guide.includes(`\`${name}\``))).toEqual([]);
    });

    it('lists all class names', () => {
        const names = new Set(classes.map(([name]) => name));
        expect(names.size).toBeGreaterThan(50);
        expect([...names].filter((name) => !guide.includes(`\`${name}\``))).toEqual([]);
    });

    it('does not list anything that does not exist', () => {
        const existing = new Set([...variables, ...classes].map(([name]) => name));
        const listed = [...guide.matchAll(/`((?:--)?bm-[\w-]+)`/g)].map((match) => match[1] ?? '');
        expect(listed.filter((name) => !existing.has(name) && name !== 'bm-app')).toEqual([]);
    });
});
