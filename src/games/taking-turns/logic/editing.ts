import type { GameProblem } from '@/application/gameModules/gameLogic.ts';
import { addItems, hasEqualItems, isEmptyItem, itemKey, type Item } from '@/domain/items.ts';
import { isDate } from '@/domain/numbers/dates.ts';
import { parseNumber } from '@/domain/numbers/numberFormat.ts';
import { preselectedUnit, type UnitType } from '@/domain/numbers/units.ts';
import { findDuplicate, nameOfEntry } from '@/domain/texts/matching.ts';
import {
    MAX_ENTRIES,
    MAX_PAIRS,
    MAX_SORT_ITEMS,
    MIN_ENTRIES,
    MIN_PAIRS,
    MIN_SORT_ITEMS,
    type SortItem,
    type SortRound,
    type Entry,
    type Game,
    type Kind,
    type Round,
    type RoundOf,
    type Pair,
} from './schema.ts';
import { categoriesOf, valuesOf } from './match.ts';
import { allItems } from './sort.ts';

const emptyPair = (): Pair => ({ category: {}, value: {} });

/** What is new in a round if its kind is chosen. */
type Content<K extends Kind> = Omit<
    RoundOf<K>,
    'kind' | 'shortName' | 'question' | 'strikes' | 'points' | 'nothingLeft'
>;

const NEW_CONTENT: { [K in Kind]: () => Content<K> } = {
    sort: () => ({
        unitType: 'year',
        direction: 'ascending',
        reference: 0,
        items: Array.from({ length: 8 }, () => ({})),
    }),
    match: () => ({
        pairs: Array.from({ length: 8 }, emptyPair),
        categoryBaits: [{}, {}],
        valueBaits: [{}, {}],
    }),
    list: () => ({ numbered: true, entries: Array.from({ length: 10 }, () => ({ text: '' })) }),
};

export function createGame(name: string): Game {
    return {
        name,
        winCondition: { type: 'playAll' },
        tiebreakerCount: 0,
        defaults: { kind: 'sort' },
        rounds: [],
    };
}

const newRound = (kind: Kind) => ({ kind, question: '', ...NEW_CONTENT[kind]() }) as Round;

export const createRound = ({ defaults: { kind } }: Game): Round => newRound(kind);

/** Keeps everything that all kinds have. */
export function changeKind(round: Round, kind: Kind): Round {
    if (round.kind === kind) return round;
    const { shortName, question, strikes, points, nothingLeft } = round;
    return {
        ...newRound(kind),
        ...(shortName !== undefined && { shortName }),
        question,
        ...(strikes !== undefined && { strikes }),
        ...(points !== undefined && { points }),
        ...(nothingLeft !== undefined && { nothingLeft }),
    };
}

/** The short name, or else the question. */
export const roundLabel = ({ shortName, question }: Round): string =>
    [shortName, question].map((text) => text?.trim() ?? '').find((text) => text !== '') ?? '';

/** From a pasted line like `Mount Everest | Sagarmatha`. */
export const toEntry = (parts: readonly string[]): Entry => ({
    text: parts.filter((part) => part !== '').join(' | '),
});

export const addEntries = (entries: readonly Entry[], added: readonly Entry[]): Entry[] =>
    addItems(entries, added, {
        isEmpty: ({ text, detail = '' }) => text.trim() === '' && detail.trim() === '',
        create: (): Entry => ({ text: '' }),
        min: MIN_ENTRIES,
        max: MAX_ENTRIES,
    });

// Sort

/** Values of another kind would make no sense. */
export function changeUnitType(round: SortRound, unitType: UnitType): SortRound {
    const fits = ({ value }: SortItem) => (typeof value === 'string') === (unitType === 'date');
    const withFitting = (items: readonly SortItem[]) =>
        items.map((item) => {
            if (fits(item)) return item;
            const { value: _old, ...rest } = item;
            return rest;
        });
    const { unit: _old, tiebreaker, ...rest } = round;
    const unit = preselectedUnit(unitType);
    return {
        ...rest,
        unitType,
        ...(unit !== undefined && { unit }),
        items: withFitting(round.items),
        ...(tiebreaker && { tiebreaker: { ...tiebreaker, items: withFitting(tiebreaker.items) } }),
    };
}

/** The reference stays the same item if others are added, moved or removed. */
export function changeSortItems(round: SortRound, items: SortItem[]): SortRound {
    const reference = round.items[round.reference];
    const moved = reference ? items.indexOf(reference) : -1;
    const isEdited = moved === -1 && items.length === round.items.length;
    return { ...round, items, reference: moved !== -1 ? moved : isEdited ? round.reference : 0 };
}

/** From a pasted line like `Alien | 1979`. */
export function toSortItem(parts: readonly string[], unitType: UnitType): SortItem {
    const text = parts.slice(0, -1).join(' | ');
    const last = parts.at(-1) ?? '';
    const value = unitType === 'date' ? (isDate(last) ? last : null) : parseNumber(last);
    if (parts.length < 2 || value === null) return { text: parts.join(' | ') };
    return { text, value };
}

const isEmptySortItem = (item: SortItem) => isEmptyItem(item) && item.value === undefined;

/** The reference can move, as empty items before it are removed. */
export function addSortItems(round: SortRound, added: readonly SortItem[]): SortRound {
    return changeSortItems(
        round,
        addItems(round.items, added, {
            isEmpty: isEmptySortItem,
            create: () => ({}),
            min: MIN_SORT_ITEMS,
            max: MAX_SORT_ITEMS,
        }),
    );
}

/** An item from the middle has the most possible places around it. Null if there are no values to compare. */
export function middleItem({ items }: SortRound): number | null {
    const sorted = items
        .flatMap(({ value }, index) => (value === undefined ? [] : [{ index, value }]))
        .sort((a, b) => (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
    return sorted.length < MIN_SORT_ITEMS
        ? null
        : (sorted[Math.floor((sorted.length - 1) / 2)]?.index ?? null);
}

// Match

/** From a pasted line like `Volkswagen | Golf`. */
export function toPair([category = '', ...value]: readonly string[]): Pair {
    const text = value.join(' | ');
    return { category: category === '' ? {} : { text: category }, value: text === '' ? {} : { text } };
}

export const addPairs = (pairs: readonly Pair[], added: readonly Pair[]): Pair[] =>
    addItems(pairs, added, {
        isEmpty: ({ category, value }) => isEmptyItem(category) && isEmptyItem(value),
        create: emptyPair,
        min: MIN_PAIRS,
        max: MAX_PAIRS,
    });

/** Each problem with the name of its field in the editor. */
const PROBLEMS = {
    questionMissing: { field: 'question', unfilled: true },
    unitMissing: { field: 'unit', unfilled: true },
    itemMissing: { field: 'items', unfilled: true },
    valueMissing: { field: 'items', unfilled: true },
    equalItems: { field: 'items', unfilled: false },
    equalValues: { field: 'items', unfilled: false, severity: 'warning' },
    tiebreakerItemMissing: { field: 'tiebreaker', unfilled: true },
    tiebreakerValueMissing: { field: 'tiebreaker', unfilled: true },
    equalTiebreakerItems: { field: 'tiebreaker', unfilled: false },
    equalTiebreakerValues: { field: 'tiebreaker', unfilled: false, severity: 'warning' },
    entryMissing: { field: 'entries', unfilled: true },
    equalEntries: { field: 'entries', unfilled: false },
    pairMissing: { field: 'pairs', unfilled: true },
    categoryBaitMissing: { field: 'categoryBaits', unfilled: true },
    valueBaitMissing: { field: 'valueBaits', unfilled: true },
    equalCategoryBait: { field: 'categoryBaits', unfilled: false, severity: 'warning' },
    equalValueBait: { field: 'valueBaits', unfilled: false, severity: 'warning' },
} as const satisfies Record<string, Omit<GameProblem, 'code' | 'roundIndex'>>;
type ProblemCode = keyof typeof PROBLEMS;

const when = (condition: boolean, code: ProblemCode): ProblemCode[] => (condition ? [code] : []);

const hasNoValue = ({ value }: SortItem) => value === undefined;

function hasEqualValues(items: readonly SortItem[]): boolean {
    const values = items.flatMap(({ value }) => value ?? []);
    return new Set(values).size < values.length;
}

/** Then it is not clear what the bait is. */
function hasPartnerLike(baits: readonly Item[], partners: readonly Item[]): boolean {
    const keys = new Set(partners.map(itemKey));
    return baits.some((bait) => !isEmptyItem(bait) && keys.has(itemKey(bait)));
}

function problemsOfKind(round: Round): ProblemCode[] {
    switch (round.kind) {
        case 'sort': {
            const { items, tiebreaker, unitType, unit = '' } = round;
            const added = tiebreaker?.items ?? [];
            // Two problems for the same pair would be confusing.
            const areItemsEqual = hasEqualItems(items);
            const areValuesEqual = hasEqualValues(items);
            return [
                ...when(unitType === 'custom' && unit.trim() === '', 'unitMissing'),
                ...when(items.some(isEmptyItem), 'itemMissing'),
                ...when(items.some(hasNoValue), 'valueMissing'),
                ...when(areItemsEqual, 'equalItems'),
                ...when(areValuesEqual, 'equalValues'),
                ...when(added.some(isEmptyItem), 'tiebreakerItemMissing'),
                ...when(added.some(hasNoValue), 'tiebreakerValueMissing'),
                ...when(!areItemsEqual && hasEqualItems([...items, ...added]), 'equalTiebreakerItems'),
                ...when(!areValuesEqual && hasEqualValues([...items, ...added]), 'equalTiebreakerValues'),
            ];
        }
        case 'list': {
            const texts = round.entries.map(({ text }) => text);
            return [
                ...when(
                    texts.some((text) => nameOfEntry(text) === ''),
                    'entryMissing',
                ),
                ...when(findDuplicate(texts) !== null, 'equalEntries'),
            ];
        }
        case 'match': {
            const { pairs, categoryBaits, valueBaits } = round;
            const categories = pairs.map(({ category }) => category);
            const values = pairs.map(({ value }) => value);
            return [
                ...when([...categories, ...values].some(isEmptyItem), 'pairMissing'),
                ...when(categoryBaits.some(isEmptyItem), 'categoryBaitMissing'),
                ...when(valueBaits.some(isEmptyItem), 'valueBaitMissing'),
                ...when(hasPartnerLike(categoryBaits, categories), 'equalCategoryBait'),
                ...when(hasPartnerLike(valueBaits, values), 'equalValueBait'),
            ];
        }
    }
}

export function findProblems(game: Game): GameProblem[] {
    return game.rounds.flatMap((round, roundIndex) =>
        [...when(round.question.trim() === '', 'questionMissing'), ...problemsOfKind(round)].map((code) => ({
            code,
            roundIndex,
            ...PROBLEMS[code],
        })),
    );
}

function itemsOf(round: Round): readonly Item[] {
    switch (round.kind) {
        case 'sort':
            return allItems(round);
        case 'list':
            return [];
        case 'match':
            return [...categoriesOf(round), ...valuesOf(round)];
    }
}

export function listAssets({ rounds }: Game): string[] {
    return rounds.flatMap(itemsOf).flatMap(({ image }) => image ?? []);
}
