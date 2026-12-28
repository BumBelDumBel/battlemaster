import { useMemo, type ReactNode } from 'react';
import type { LoadedBattle, LoadedGame } from '@/application/battle/loadBattle.ts';
import type { BattleView } from '@/application/protocol/battleView.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import type { GameModule } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { useGameModule } from '../state/services.ts';
import { GameStage, StageFrameContext } from '../widgets/GameStage.tsx';
import type { CorrectPoints } from '../widgets/PointButtons.tsx';
import { QuestionBlock } from '../widgets/Question.tsx';
import styles from './RoundScreen.module.css';

export interface CurrentRound {
    game: LoadedGame;
    module: GameModule;
    gameIndex: number;
    roundIndex: number;
    /** What the module of the game knows about the round. */
    state: unknown;
}

/** The round that is being played, or null if there is none or the file is missing. */
export function useCurrentRound(
    battle: LoadedBattle | null,
    view: BattleView | null,
    state: unknown,
): CurrentRound | null {
    const gameIndex = view?.game?.index ?? 0;
    const game = battle?.games[gameIndex];
    const module = useGameModule(game?.logic.type);
    if (view?.phase !== 'round' || !view.game || !game || !module) return null;
    if (state === null || state === undefined) return null;
    return { game, module, gameIndex, roundIndex: view.game.roundIndex, state };
}

interface RoundScreenProps {
    view: BattleView;
    nextButton?: ReactNode;
    onCorrect?: CorrectPoints | undefined;
    /** The view of the game. Null if there is nothing to show, e.g. right after resuming a battle. */
    children: ReactNode;
}

/** Everything around a round that is the same for all games. */
export function RoundScreen({ view, nextButton = null, onCorrect, children }: RoundScreenProps) {
    const t = useTexts();
    const { game, players } = view;
    const roundNumber = !game
        ? ''
        : game.tiebreakerIndex === null
          ? t('battle.round', roundNumbers(game))
          : t('battle.tiebreaker', { number: game.tiebreakerIndex + 1 });
    const negativePoints = game?.negativePoints ?? false;
    const frame = useMemo(
        () => ({
            roundNumber,
            players,
            nextButton,
            onCorrect: onCorrect ?? null,
            negativePoints,
        }),
        [roundNumber, players, nextButton, onCorrect, negativePoints],
    );
    return (
        <StageFrameContext value={frame}>
            {children ?? (
                <GameStage
                    main={
                        <QuestionBlock>
                            <p className={styles.empty}>
                                {view.roundFinished ? t('battle.roundOver') : t('battle.missingRound')}
                            </p>
                        </QuestionBlock>
                    }
                />
            )}
        </StageFrameContext>
    );
}

export function roundNumbers({ roundIndex, roundCount }: NonNullable<BattleView['game']>) {
    return { round: formatNumber(roundIndex + 1), count: formatNumber(roundCount) };
}
