import type { LoadedBattle } from '../battle/loadBattle.ts';
import { regularRoundCount } from '../battle/loadBattle.ts';

/** A battle can be played, but contains something that the Creator cannot show. */
export class NotEditableError extends Error {
    readonly gameType: string;
    /** Key of a text of the game, below `notEditable`. */
    readonly code: string;
    readonly gameIndex: number;
    readonly isTiebreakerGame: boolean;
    readonly roundIndex: number;
    readonly tiebreakerIndex: number | undefined;

    constructor(
        gameType: string,
        code: string,
        place: {
            gameIndex: number;
            isTiebreakerGame: boolean;
            roundIndex: number;
            tiebreakerIndex: number | undefined;
        },
    ) {
        super(`${code} in round ${place.roundIndex} of game ${place.gameIndex}`);
        this.name = 'NotEditableError';
        this.gameType = gameType;
        this.code = code;
        this.gameIndex = place.gameIndex;
        this.isTiebreakerGame = place.isTiebreakerGame;
        this.roundIndex = place.roundIndex;
        this.tiebreakerIndex = place.tiebreakerIndex;
    }
}

/** Fails with a NotEditableError for the first round that the Creator does not support. */
export function checkEditable({ battle, games }: Pick<LoadedBattle, 'battle' | 'games'>): void {
    for (const [gameIndex, entry] of games.entries()) {
        const { logic, game } = entry;
        for (const [roundIndex, round] of logic.getRounds(game).entries()) {
            const code = logic.whyNotEditable?.(round) ?? null;
            if (code === null) continue;
            const index = roundIndex - regularRoundCount(entry);
            const tiebreakerIndex = index >= 0 ? index : undefined;
            throw new NotEditableError(logic.type, code, {
                gameIndex,
                isTiebreakerGame: gameIndex >= games.length - battle.tiebreakerCount,
                roundIndex,
                tiebreakerIndex,
            });
        }
    }
}
