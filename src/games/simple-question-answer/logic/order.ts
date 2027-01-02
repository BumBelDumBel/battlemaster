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
