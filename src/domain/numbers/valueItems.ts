import { z } from 'zod';
import { isEmptyItem, itemShape } from '../items.ts';
import { isDate } from './dates.ts';
import { parseNumber } from './numberFormat.ts';
import type { UnitType } from './units.ts';

/** Items that are compared by a value, which all of them have in the same unit. */

export const valueItemSchema = z.object({
    ...itemShape,
    /** A number, or a date as `YYYY-MM-DD`. Missing as long as the round is unfinished. */
    value: z.union([z.number(), z.iso.date()]).optional(),
});
export type ValueItem = z.infer<typeof valueItemSchema>;

export const isEmptyValueItem = (item: ValueItem) => isEmptyItem(item) && item.value === undefined;

/** Removes all values that make no sense for the unit type, as dates are written differently. */
export function withFittingValues(items: readonly ValueItem[], unitType: UnitType): ValueItem[] {
    return items.map((item) => {
        if ((typeof item.value === 'string') === (unitType === 'date')) return item;
        const { value: _old, ...rest } = item;
        return rest;
    });
}

/** From a pasted line like `Alien | 1979`. */
export function toValueItem(parts: readonly string[], unitType: UnitType): ValueItem {
    const text = parts.slice(0, -1).join(' | ');
    const last = parts.at(-1) ?? '';
    const value = unitType === 'date' ? (isDate(last) ? last : null) : parseNumber(last);
    if (parts.length < 2 || value === null) return { text: parts.join(' | ') };
    return { text, value };
}
