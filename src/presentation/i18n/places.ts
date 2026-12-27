import type { AppTexts } from './en.ts';
import type { Translate } from './texts.ts';

interface Place {
    gameIndex: number;
    /** The game is only played if the battle is tied. */
    isTiebreakerGame?: boolean | undefined;
    roundIndex: number | null;
    /** The position among the tiebreaker rounds, if the round is one of them. */
    tiebreakerIndex?: number | undefined;
}

/** Names a game or one of its rounds, e.g. "Game 1, round 2". */
export function placeName(t: Translate<AppTexts>, place: Place): string {
    const { gameIndex, isTiebreakerGame, roundIndex, tiebreakerIndex } = place;
    const game = isTiebreakerGame
        ? t('problems.inTiebreakerGame')
        : t('problems.inGame', { game: gameIndex + 1 });
    if (tiebreakerIndex !== undefined)
        return t('problems.inTiebreaker', { game, round: tiebreakerIndex + 1 });
    return roundIndex === null ? game : t('problems.inRound', { game, round: roundIndex + 1 });
}
