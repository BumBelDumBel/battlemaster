import { movesOn, type Board, type KindRules } from './board.ts';
import type { ListRound } from './schema.ts';

/** Both numbers of a move are the position of the entry. Whether an answer is an entry is decided by the host. */

const isOnBoard = (board: Board, entry: number) => movesOn(board).some(({ item }) => item === entry);

export const listRules: KindRules<ListRound> = {
    isPossible: ({ entries }, board, { item, place }) =>
        item < entries.length && item === place && !isOnBoard(board, item),
    isRight: () => true,
    isNothingLeft: ({ entries }, { solved }) => solved.length >= entries.length,
    missing: ({ entries }, board) =>
        entries.flatMap((_, item) => (isOnBoard(board, item) ? [] : [{ item, place: item }])),
};
