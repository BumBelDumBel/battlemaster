import type { Item } from '@/domain/items.ts';
import { titleOf } from '@/domain/items.ts';

/** For the labels of buttons. Pictures without a text are called like their file. */
export const itemName = ({ text = '', image = '' }: Item) =>
    text.trim() === '' ? titleOf(image.split('/').at(-1) ?? '') : text.trim();
