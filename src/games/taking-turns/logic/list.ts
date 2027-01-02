import { isOnBoard, type KindRules } from './board.ts';
import type { ListRound } from './schema.ts';

/** Both numbers of a move are the position of the entry. Whether an answer is an entry is decided by the host. */
export const listRules: KindRules<ListRound> = {
    isPossible: ({ entries }, board, { item, place }) =>
        item < entries.length && item === place && !isOnBoard(board, item),
    isRight: () => true,
    isNothingLeft: ({ entries }, { solved }) => solved.length >= entries.length,
    missing: ({ entries }, board) => [...entries.keys()].filter((item) => !isOnBoard(board, item)),
    rightPlace: (_round, _board, item) => item,
};
