import { seedOf, shuffledIndexes } from '@/domain/random.ts';
import type { Count } from './counting.ts';
import type { OrderType } from './schema.ts';

/** Items that have to be put in order. They are identified by their position in the correct one. */

/**
 * What all players start with. It is calculated from the contents, so that it is the same for everyone and also
 * after reconnecting. It is never the solution.
 */
export function startOrderOf({ items }: Pick<OrderType, 'items'>): number[] {
    const contents = items.map(({ text = '', image = '' }) => [text, image]);
    const order = shuffledIndexes(items.length, seedOf(JSON.stringify(contents)));
    const isSolution = order.every((item, place) => item === place);
    return isSolution ? [...order.slice(1), ...order.slice(0, 1)] : order;
}

/** Whether every item occurs once. */
export function isCompleteOrder(order: readonly number[], { items }: Pick<OrderType, 'items'>): boolean {
    return (
        order.length === items.length &&
        new Set(order).size === items.length &&
        order.every((item) => item < items.length)
    );
}

export function countInPlace(order: readonly number[]): Count {
    const right = order.filter((item, place) => item === place).length;
    return { right, wrong: order.length - right };
}

/** Reads what can be compared from a text, e.g. `8 849 m`, `2.9 billion $` or `24.12.1999`. */
function readValue(text: string): { value: number; unit: string } | null {
    const compact = text.trim().replace(/(?<=\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/g, '');
    const [, year, month, day] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(compact) ?? [];
    const [, otherDay, otherMonth, otherYear] = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(compact) ?? [];
    const date = [year ?? otherYear, month ?? otherMonth, day ?? otherDay].map(Number);
    if (date.every(Number.isFinite)) {
        const [y = 0, m = 0, d = 0] = date;
        return { value: y * 10_000 + m * 100 + d, unit: 'date' };
    }
    const found = /(?<![\d\p{L}])[-−]?\d+(?:[.,]\d+)*/u.exec(compact);
    if (!found) return null;
    const [written] = found;
    const digits = written.replace('−', '-');
    // Commas in front of three digits only group the thousands.
    const isGrouped = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(digits);
    const value = Number(isGrouped ? digits.replaceAll(',', '') : digits.replace(',', '.'));
    if (!Number.isFinite(value)) return null;
    const unit = `${compact.slice(0, found.index)}|${compact.slice(found.index + written.length)}`;
    return { value, unit: unit.replace(/\s/g, '').toLowerCase() };
}

/**
 * Whether the values only rise or only fall, no matter in which direction. Only values with the same unit are
 * compared, and everything without a number is ignored.
 */
export function isInOrder(details: readonly string[]): boolean {
    const byUnit = new Map<string, number[]>();
    for (const found of details.map(readValue)) {
        if (found) byUnit.set(found.unit, [...(byUnit.get(found.unit) ?? []), found.value]);
    }
    return [...byUnit.values()].every((values) => {
        const changes = values.slice(1).map((value, index) => value - (values[index] ?? 0));
        return changes.every((change) => change >= 0) || changes.every((change) => change <= 0);
    });
}
