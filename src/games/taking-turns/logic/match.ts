import { itemKey, type Item } from '@/domain/items.ts';
import { seedOf, shuffledIndexes } from '@/domain/random.ts';
import { isOnBoard, movesOn, type Board, type KindRules, type Move } from './board.ts';
import type { MatchRound } from './schema.ts';

/**
 * Values are put below categories. The `item` of a move is the position of a value, and its `place` is that of a
 * category. On both sides, the baits continue the positions of the pairs.
 */

type Shown = Pick<Board, 'solved' | 'revealed'>;

export const categoriesOf = ({ pairs, categoryBaits }: MatchRound): readonly Item[] => [
    ...pairs.map(({ category }) => category),
    ...categoryBaits,
];

export const valuesOf = ({ pairs, valueBaits }: MatchRound): readonly Item[] => [
    ...pairs.map(({ value }) => value),
    ...valueBaits,
];

/** Each side has its own mixed order, so that partners do not stand next to each other. The same for everyone. */
export function mixedOrder(round: MatchRound) {
    const [categories, values] = [categoriesOf(round), valuesOf(round)];
    const contents = JSON.stringify([categories, values].map((items) => items.map(itemKey)));
    return {
        categories: shuffledIndexes(categories.length, seedOf(`categories ${contents}`)),
        values: shuffledIndexes(values.length, seedOf(`values ${contents}`)),
    };
}

/** What looks the same is interchangeable, so only the contents are compared. */
const pairKey = (category: Item | undefined, value: Item | undefined) =>
    JSON.stringify([itemKey(category ?? {}), itemKey(value ?? {})]);

const keysOf = (round: MatchRound) => round.pairs.map(({ category, value }) => pairKey(category, value));

const keyOfMove = (round: MatchRound, { item, place }: Move) =>
    pairKey(categoriesOf(round)[place], valuesOf(round)[item]);

/** One entry for each pair: how it is on the board, or how it could still be put there. */
export function progressOf(round: MatchRound, board: Shown): { move: Move; isDone: boolean }[] {
    const moves = movesOn(board).map((move) => ({ move, key: keyOfMove(round, move) }));
    const done = keysOf(round).map((key) => {
        const index = moves.findIndex((other) => other.key === key);
        return index === -1 ? null : (moves.splice(index, 1)[0]?.move ?? null);
    });
    const freeValues = [...valuesOf(round).entries()].filter(([item]) => !isOnBoard(board, item));
    const freeCategories = [...categoriesOf(round).entries()].filter(([place]) => !isTaken(board, place));
    const take = (free: [number, Item][], wanted: Item) => {
        const index = free.findIndex(([, item]) => itemKey(item) === itemKey(wanted));
        return free.splice(index, 1)[0]?.[0] ?? 0;
    };
    return done.map((move, index) => {
        const { category = {}, value = {} } = round.pairs[index] ?? {};
        return move
            ? { move, isDone: true }
            : {
                  move: { item: take(freeValues, value), place: take(freeCategories, category) },
                  isDone: false,
              };
    });
}

const isTaken = (board: Shown, place: number) => movesOn(board).some((move) => move.place === place);

const missingMoves = (round: MatchRound, board: Shown): Move[] =>
    progressOf(round, board).flatMap(({ move, isDone }) => (isDone ? [] : move));

export const matchRules: KindRules<MatchRound> = {
    isPossible: (round, board, { item, place }) =>
        item < valuesOf(round).length &&
        place < categoriesOf(round).length &&
        !isOnBoard(board, item) &&
        !isTaken(board, place),
    // The same pair can occur several times, and each of them only counts once.
    isRight: (round, board, move) => {
        const key = keyOfMove(round, move);
        const used = movesOn(board).filter((other) => keyOfMove(round, other) === key);
        return used.length < keysOf(round).filter((other) => other === key).length;
    },
    isNothingLeft: ({ pairs }, { solved }) => solved.length >= pairs.length,
    missing: (round, board) => missingMoves(round, board).map(({ item }) => item),
    rightPlace: (round, board, item) =>
        missingMoves(round, board).find((move) => move.item === item)?.place ?? 0,
};
