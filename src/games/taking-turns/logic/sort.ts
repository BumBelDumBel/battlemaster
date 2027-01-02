import { seedOf, shuffledIndexes } from '@/domain/random.ts';
import { isOnBoard, movesOn, type Board, type KindRules } from './board.ts';
import type { SortItem, SortRound } from './schema.ts';

/**
 * Items are put into a list, which has one of them from the beginning. Tiebreaker items continue the positions of the
 * normal ones. The place of a move is the position in the list at that moment, so places do not say anything about
 * the values.
 */

/** All items of the round. Players only see those at the end if they are played. */
export const allItems = ({ items, tiebreaker }: SortRound): readonly SortItem[] => [
    ...items,
    ...(tiebreaker?.items ?? []),
];

type Shown = Pick<Board, 'solved' | 'revealed' | 'hasTiebreaker'>;

/** The list from its start to its end. */
export const sortedItems = ({ reference }: SortRound, board: Shown): number[] =>
    movesOn(board).reduce((list, { item, place }) => list.toSpliced(place, 0, item), [reference]);

/** Everything that takes part at the moment. */
const activeCount = ({ items, tiebreaker }: SortRound, { hasTiebreaker }: Shown) =>
    items.length + (hasTiebreaker ? (tiebreaker?.items.length ?? 0) : 0);

const missingItems = (round: SortRound, board: Shown): number[] =>
    Array.from({ length: activeCount(round, board) }, (_, item) => item).filter(
        (item) => item !== round.reference && !isOnBoard(board, item),
    );

/** What can be chosen, in a mixed order. Calculated from the contents, so that it is the same for everyone. */
export function pileOf(round: SortRound, board: Shown): number[] {
    const missing = missingItems(round, board);
    // Everyone gets the same item until someone is right.
    if (board.hasTiebreaker && round.tiebreaker?.release === 'oneByOne') return missing.slice(0, 1);
    const items = allItems(round);
    const contents = items.map(({ text = '', image = '' }) => [text, image]);
    const order = shuffledIndexes(items.length, seedOf(JSON.stringify(contents)));
    return order.filter((item) => missing.includes(item));
}

/** Negative if the first one comes earlier in the list. */
function compareItems(round: SortRound, a: number, b: number): number {
    const items = allItems(round);
    const [first, second] = [items[a]?.value ?? 0, items[b]?.value ?? 0];
    // Dates are written in a way that also sorts them.
    const difference = first < second ? -1 : first > second ? 1 : 0;
    return round.direction === 'ascending' ? difference : -difference;
}

export const sortRules: KindRules<SortRound> = {
    isPossible: (round, board, { item, place }) =>
        pileOf(round, board).includes(item) && place <= sortedItems(round, board).length,
    // Everything in the list is right, so only the neighbors matter. Equal values are right in both orders.
    isRight: (round, board, { item, place }) => {
        const list = sortedItems(round, board);
        const [before, after] = [list[place - 1], list[place]];
        return (
            (before === undefined || compareItems(round, before, item) <= 0) &&
            (after === undefined || compareItems(round, item, after) <= 0)
        );
    },
    isNothingLeft: (round, board) => board.solved.length >= activeCount(round, board) - 1,
    missing: missingItems,
    rightPlace: (round, board, item) =>
        sortedItems(round, board).filter((other) => compareItems(round, other, item) <= 0).length,
};

/** All items in the right order, including those that are only played as a tiebreaker. */
export const solutionOf = (round: SortRound): number[] =>
    [...allItems(round).keys()].sort((a, b) => compareItems(round, a, b));
