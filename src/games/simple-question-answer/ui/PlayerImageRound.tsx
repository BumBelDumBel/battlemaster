import { useState } from 'react';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { TurnGlow } from '@/presentation/widgets/TurnGlow.tsx';
import type { Spot } from '@/domain/geo/flat.ts';
import { revealedSolution, type GivenAnswer } from '../logic/round.ts';
import { spotTargetOf, type ImagePinType, type Round } from '../logic/schema.ts';
import { ImageButtons, ImageScene, useImageView, usePlayerPins } from './ImageScene.tsx';
import { PinPanel } from './PinPanel.tsx';
import type { PlayerProps } from './PlayerStage.tsx';
import { Question } from './Question.tsx';
import { SolutionBanner } from './SolutionBanner.tsx';
import { useGameTexts } from './texts.ts';

interface PlayerImageRoundProps extends PlayerProps {
    round: Round;
    answerType: ImagePinType;
}

const spotOf = (answer: GivenAnswer | null): Spot | null => (answer && 'x' in answer ? answer : null);

/** The pin is placed on the picture and logged in below it. */
export function PlayerImageRound(props: PlayerImageRoundProps) {
    const { round, answerType, view, you, players, assets, hostNow, act } = props;
    const t = useGameTexts();
    const [chosen, setChosen] = useState(() => spotOf(view.ownAnswer ?? view.ownDraft));
    const canPlace = view.step === 'answering' && !view.ownAnswer;
    const own = canPlace ? chosen : spotOf(view.ownAnswer);
    const solution = revealedSolution(round, view);
    const isSolved = solution !== null;
    const control = useImageView(isSolved);
    const pins = usePlayerPins(players, view.shown, you, own, canPlace);
    return (
        <>
            <TurnGlow isOn={view.timer !== null} timer={view.timer} hostNow={hostNow} />
            <GameStage
                main={
                    <ImageScene
                        answerType={answerType}
                        control={control}
                        assets={assets}
                        pins={pins}
                        ownPin={canPlace ? you : null}
                        target={isSolved ? spotTargetOf(round.answer) : null}
                        onPlace={canPlace ? setChosen : undefined}
                    >
                        <Question
                            round={round}
                            game={props.game}
                            clips={view.clips}
                            covered={view.covered}
                            removals={view.removals}
                            assets={assets}
                            hostNow={hostNow}
                            isSolved={isSolved}
                        />
                        {solution !== null && <SolutionBanner answerType={answerType} answer={solution} />}
                    </ImageScene>
                }
                center={
                    <PinPanel
                        view={view}
                        players={players}
                        hostNow={hostNow}
                        act={act}
                        answer={own}
                        hint={t('play.placePinOnImage')}
                        reset={<ImageButtons answerType={answerType} control={control} />}
                    />
                }
            />
        </>
    );
}
