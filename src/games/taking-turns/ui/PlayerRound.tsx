import type { PlayerRoundProps } from '@/presentation/gameModules/gameUi.ts';
import { Countdown } from '@/presentation/widgets/Countdown.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { PointWinners } from '@/presentation/widgets/PointWinners.tsx';
import { QuestionBlock, QuestionText } from '@/presentation/widgets/Question.tsx';
import { TurnGlow } from '@/presentation/widgets/TurnGlow.tsx';
import { isOpen, type PlayerAction, type PlayerView } from '../logic/round.ts';
import type { Game } from '../logic/schema.ts';
import { Board } from './Board.tsx';

type Props = PlayerRoundProps<Game, PlayerView, PlayerAction>;

/** Players say their answers aloud, so they only watch the board. */
export function PlayerRound({ game, roundIndex, view, you, players, assets, hostNow }: Props) {
    const round = game.rounds[roundIndex];
    if (!round) return null;
    return (
        <>
            <TurnGlow isOn={isOpen(view) && view.turn === you} timer={view.timer} hostNow={hostNow} />
            <GameStage
                main={
                    <>
                        <QuestionBlock>
                            <QuestionText>{round.question}</QuestionText>
                        </QuestionBlock>
                        <Board round={round} shown={view} assets={assets} />
                    </>
                }
                center={
                    view.points ? (
                        <PointWinners points={view.points} players={players} />
                    ) : (
                        <Countdown timer={view.timer} hostNow={hostNow} />
                    )
                }
            />
        </>
    );
}
