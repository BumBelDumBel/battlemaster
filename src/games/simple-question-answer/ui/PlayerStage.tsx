import type { ReactNode } from 'react';
import type { PlayerRoundProps } from '@/presentation/gameModules/gameUi.ts';
import { Countdown } from '@/presentation/widgets/Countdown.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { TurnGlow } from '@/presentation/widgets/TurnGlow.tsx';
import { revealedSolution, type PlayerAction, type PlayerView } from '../logic/round.ts';
import type { Game, Round } from '../logic/schema.ts';
import { Question } from './Question.tsx';
import styles from './Round.module.css';
import { SolutionBanner } from './SolutionBanner.tsx';

export type PlayerProps = PlayerRoundProps<Game, PlayerView, PlayerAction>;

interface PlayerStageProps extends PlayerProps {
    round: Round;
    /** Everything between the question and the solution. */
    board?: ReactNode;
    /** What the player can do. */
    panel: ReactNode;
}

/** What players see in every round without a map. */
export function PlayerStage({ round, board, panel, game, view, you, assets, hostNow }: PlayerStageProps) {
    const solution = revealedSolution(round, view);
    // While answering is open, there is only a timer if everyone answers at the same time.
    const isTurn = view.step === 'buzzed' ? view.buzzedBy === you : view.timer !== null;
    return (
        <>
            <TurnGlow isOn={isTurn} timer={view.timer} hostNow={hostNow} />
            <GameStage
                main={
                    <>
                        <Question
                            round={round}
                            game={game}
                            clips={view.clips}
                            covered={view.covered}
                            removals={view.removals}
                            assets={assets}
                            hostNow={hostNow}
                            isSolved={solution !== null}
                        />
                        {board}
                        {solution !== null && (
                            <SolutionBanner answerType={round.answerType} answer={solution} />
                        )}
                    </>
                }
                center={
                    <div className={styles.center}>
                        <Countdown timer={view.timer} hostNow={hostNow} />
                        {panel}
                    </div>
                }
            />
        </>
    );
}
