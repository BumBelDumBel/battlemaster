import { useState } from 'react';
import type { PlayerRoundProps } from '@/presentation/gameModules/gameUi.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { answerColor } from '@/presentation/widgets/answerColor.ts';
import { Buzzer } from '@/presentation/widgets/Buzzer.tsx';
import { Countdown } from '@/presentation/widgets/Countdown.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { TurnGlow } from '@/presentation/widgets/TurnGlow.tsx';
import { pickLimits } from '../logic/judging.ts';
import { revealedSolution, type GivenAnswer, type PlayerAction, type PlayerView } from '../logic/round.ts';
import { hasBuzzer, type Game, type Round } from '../logic/schema.ts';
import { AnswerBoard } from './AnswerBoard.tsx';
import { AnswerForm } from './AnswerForm.tsx';
import { colorOf, useAnswerFormat } from './formatAnswer.ts';
import { HintBoard } from './HintBoard.tsx';
import { PlayerMapRound } from './PlayerMapRound.tsx';
import { PointWinners } from './PointWinners.tsx';
import { Question } from './Question.tsx';
import styles from './Round.module.css';
import { SolutionBanner } from './SolutionBanner.tsx';
import { useGameTexts } from './texts.ts';
import { ToleranceBoard } from './ToleranceBoard.tsx';

type Props = PlayerRoundProps<Game, PlayerView, PlayerAction>;

export function PlayerRound(props: Props) {
    const { game, roundIndex, view, you, assets, hostNow } = props;
    const round = game.rounds[roundIndex];
    // They are chosen on the board, but logged in below it.
    const [choices, setChoices] = useState(() => choicesOf(view.ownAnswer ?? view.ownDraft));
    if (!round) return null;
    if (round.answerType.type === 'map') {
        return <PlayerMapRound {...props} round={round} answerType={round.answerType} />;
    }
    const solution = revealedSolution(round, view);
    const isSolved = solution !== null;
    // While answering is open, there is only a timer if everyone answers at the same time.
    const isTurn = view.step === 'buzzed' ? view.buzzedBy === you : view.timer !== null;
    const canChoose = view.step === 'answering' && !view.ownAnswer;
    return (
        <>
            <TurnGlow isOn={isTurn} timer={view.timer} hostNow={hostNow} />
            <GameStage
                main={
                    <>
                        <Question
                            round={round}
                            game={props.game}
                            clips={view.clips}
                            covered={view.covered}
                            assets={assets}
                            hostNow={hostNow}
                            isSolved={isSolved}
                        />
                        {round.answerType.type === 'tolerance' && (
                            <ToleranceBoard
                                answerType={round.answerType}
                                state={view}
                                players={props.players}
                                solution={solution}
                                hostNow={hostNow}
                            />
                        )}
                        {round.answerType.type === 'hints' && (
                            <HintBoard
                                answerType={round.answerType}
                                state={view}
                                assets={assets}
                                isSolved={isSolved}
                                hostNow={hostNow}
                            />
                        )}
                        <AnswerBoard
                            round={round}
                            isSolved={isSolved}
                            ticked={view.ticked}
                            choices={view.ownAnswer ? choicesOf(view.ownAnswer) : choices}
                            onChoose={
                                canChoose
                                    ? (index) => setChoices(toggleChoice(choices, index, round))
                                    : undefined
                            }
                        />
                        {solution !== null && (
                            <SolutionBanner answerType={round.answerType} answer={solution} />
                        )}
                    </>
                }
                center={
                    <div className={styles.center}>
                        <Countdown timer={view.timer} hostNow={hostNow} />
                        {hasBuzzer(round.answerType) ? (
                            <BuzzerPanel {...props} />
                        ) : (
                            <AnswerPanel {...props} round={round} choices={choices} />
                        )}
                    </div>
                }
            />
        </>
    );
}

function choicesOf(answer: GivenAnswer | null): readonly number[] {
    return answer && 'choices' in answer ? answer.choices : [];
}

/** If only one can be chosen, another one replaces it. Otherwise, there cannot be too many. */
function toggleChoice(choices: readonly number[], index: number, { answerType }: Round): readonly number[] {
    if (answerType.type !== 'multipleChoice') return choices;
    if (choices.includes(index)) return choices.filter((other) => other !== index);
    const [, max] = pickLimits(answerType);
    if (max === 1) return [index];
    return choices.length < max ? [...choices, index].sort((a, b) => a - b) : choices;
}

function BuzzerPanel({ view, you, players, act }: Props) {
    const t = useGameTexts();
    const names = useNames(players);
    const { step, buzzedBy, opening } = view;
    const isBanned = view.banned.includes(you);
    const isFirst = step === 'buzzed' && buzzedBy === you;

    const status = () => {
        if (view.points) return <PointWinners points={view.points} players={players} />;
        // The glow says enough.
        if (isFirst) return null;
        if (buzzedBy !== null) {
            return <p className={styles.hint}>{t('play.otherBuzzed', { name: names([buzzedBy]) })}</p>;
        }
        if (view.waiting.includes(you)) return <p className={styles.hint}>{t('play.waitForStep')}</p>;
        return <p className={styles.hint}>{isBanned ? t('play.banned') : t('play.buzzHint')}</p>;
    };

    return (
        <>
            <Buzzer
                label={t('play.buzz')}
                opening={opening}
                disabled={step !== 'answering' || isBanned}
                isFirst={isFirst}
                onBuzz={() => act({ type: 'buzz', opening })}
            />
            <div className={styles.message} role="status">
                {status()}
            </div>
        </>
    );
}

interface AnswerPanelProps extends Props {
    round: Round;
    choices: readonly number[];
}

function AnswerPanel({ view, round, players, choices, act }: AnswerPanelProps) {
    const t = useGameTexts();
    const format = useAnswerFormat();
    const { step, ownAnswer, ownDraft, points } = view;
    if (step === 'answering' && !ownAnswer) {
        return (
            <AnswerForm
                answerType={round.answerType}
                choices={choices}
                draft={ownDraft}
                onDraft={(answer) => act({ type: 'draft', answer })}
                onLogIn={(answer) => act({ type: 'answer', answer })}
            />
        );
    }
    return (
        <>
            <p
                className={`${styles.ownAnswer} bm-own-answer`}
                {...answerColor(colorOf(ownAnswer ?? undefined, round.answerType))}
            >
                {ownAnswer
                    ? t('play.loggedIn', { answer: format.given(ownAnswer, round.answerType) })
                    : t('play.noAnswer')}
            </p>
            {points ? (
                <PointWinners points={points} players={players} />
            ) : (
                <p className={styles.hint}>
                    {step === 'answering' ? t('play.waitForOthers') : t('play.judging')}
                </p>
            )}
        </>
    );
}
