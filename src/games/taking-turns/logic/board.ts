import { z } from 'zod';
import type { Round } from './schema.ts';

/** What was put onto the board. What both numbers mean depends on the kind of the round. */
export const moveSchema = z.object({
    /** The position of an entry or item in the file. */
    item: z.int().min(0),
    /** Where it is on the board. */
    place: z.int().min(0),
});
export type Move = z.infer<typeof moveSchema>;

/** Only contains what everyone can see, so that players get it as well. */
export const boardShape = {
    /** Right answers of players, in the order they were given. */
    solved: z.array(moveSchema),
    /** What the host has added after the decision. */
    revealed: z.array(moveSchema),
    /** Whether the additional items of the round are played. Only for `sort`. */
    hasTiebreaker: z.boolean(),
};
export type Board = Readonly<z.infer<z.ZodObject<typeof boardShape>>>;

/** Everything that is different between the kinds of rounds. Turns, strikes and the end are the same for all. */
export interface KindRules<R extends Round> {
    isPossible(round: R, board: Board, move: Move): boolean;
    isRight(round: R, board: Board, move: Move): boolean;
    isNothingLeft(round: R, board: Board): boolean;
    /** The positions of everything that was not found. */
    missing(round: R, board: Board): number[];
    /** Where something belongs that is not on the board yet. */
    rightPlace(round: R, board: Board, item: number): number;
}

/** Everything that is on the board, no matter who has found it. */
export const movesOn = ({ solved, revealed }: Pick<Board, 'solved' | 'revealed'>): readonly Move[] => [
    ...solved,
    ...revealed,
];

export const isOnBoard = (board: Pick<Board, 'solved' | 'revealed'>, item: number) =>
    movesOn(board).some((move) => move.item === item);
