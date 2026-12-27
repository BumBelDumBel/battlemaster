export interface CommonValue<Value> {
    /** Of the first item, if they are different. */
    value: Value;
    isMixed: boolean;
}

/** Compares a value of several rounds that are edited together. There has to be at least one. */
export function common<Item, Value>(
    items: readonly Item[],
    valueOf: (item: Item) => Value,
): CommonValue<Value> {
    const values = items.map(valueOf);
    const [first] = values;
    const isMixed = values.some((value) => JSON.stringify(value) !== JSON.stringify(first));
    return { value: first as Value, isMixed };
}
