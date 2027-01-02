import { z } from 'zod';
import { assetPathSchema } from './files/battleFile.ts';

/** Small things that players put in order, connect, or look at: a text, a picture, or both. */

/** Empty as long as the round is unfinished. */
export const itemShape = { text: z.string().optional(), image: assetPathSchema.optional() };
export const itemSchema = z.object(itemShape);
export type Item = z.infer<typeof itemSchema>;

export const isEmptyItem = ({ text = '', image }: Item) => text.trim() === '' && image === undefined;

/** Two items with the same key look the same for players. */
export const itemKey = ({ text = '', image = '' }: Item) =>
    JSON.stringify([text.trim().toLowerCase(), image]);

/** Nobody could know which one of them belongs where. */
export function hasEqualItems(items: readonly Item[]): boolean {
    const contents = items.filter((item) => !isEmptyItem(item)).map(itemKey);
    return new Set(contents).size < contents.length;
}

/** Empty ones only wait for some content, so new ones replace them. */
export function addItems<T>(
    items: readonly T[],
    added: readonly T[],
    {
        isEmpty,
        create,
        min,
        max,
    }: { isEmpty: (item: T) => boolean; create: () => T; min: number; max: number },
): T[] {
    const all = [...items.filter((item) => !isEmpty(item)), ...added].slice(0, max);
    return [...all, ...Array.from({ length: Math.max(0, min - all.length) }, create)];
}

/** A pasted list: every line that is not empty, with its parts that are separated by `|`. */
export function readRows(text: string): string[][] {
    return text
        .split('\n')
        .filter((line) => line.trim() !== '')
        .map((line) => line.split('|').map((part) => part.trim()));
}

/** The name of a file without its extension. */
export const titleOf = (fileName: string) => fileName.replace(/(?<=.)\.[^.]*$/, '');

/** For labels and the log. Pictures without a text are called like their file. */
export const itemName = ({ text = '', image = '' }: Item) =>
    text.trim() === '' ? titleOf(image.split('/').at(-1) ?? '') : text.trim();
