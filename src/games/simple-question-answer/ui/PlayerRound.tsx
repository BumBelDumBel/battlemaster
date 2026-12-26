import type { PlayerRoundProps } from '@/presentation/gameModules/gameUi.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { Buzzer } from '@/presentation/widgets/Buzzer.tsx';
import { Countdown } from '@/presentation/widgets/Countdown.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { TurnGlow } from '@/presentation/widgets/TurnGlow.tsx';
import type { PlayerAction, PlayerView } from '../logic/round.ts';
import type { Game, Round } from '../logic/schema.ts';
import { AnswerForm } from './AnswerForm.tsx';
import { formatGiven } from './formatAnswer.ts';
import { PointWinners } from './PointWinners.tsx';
import { Question } from './Question.tsx';
import styles from './Round.module.css';
import { SolutionBanner } from './SolutionBanner.tsx';
import { useGameTexts } from './texts.ts';

type Props = PlayerRoundProps<Game, PlayerView, PlayerAction>;

export function PlayerRound(props: Props) {
    const { game, roundIndex, view, you, assets, hostNow } = props;
    const round = game.rounds[roundIndex];
    if (!round) return null;
    return (
        <>
            {view.step === 'buzzed' && view.buzzedBy === you && (
                <TurnGlow since={view.timerSince} hostNow={hostNow} />
            )}
            <GameStage
                main={
                    <>
                        <Question
                            round={round}
                            clips={view.clips}
                            assets={assets}
                            hostNow={hostNow}
                            isSolved={view.solution !== null}
                        />
                        {view.solution !== null && (
                            <SolutionBanner answerType={round.answerType} answer={view.solution} />
                        )}
                    </>
                }
                center={
                    <div className={styles.center}>
                        <Countdown since={view.timerSince} hostNow={hostNow} />
                        {round.answerType.type === 'buzzer' ? (
                            <BuzzerPanel {...props} />
                        ) : (
                            <AnswerPanel {...props} round={round} />
                        )}
                    </div>
                }
            />
        </>
    );
}

function BuzzerPanel({ view, you, players, act }: Props) {
    const t = useGameTexts();
    const names = useNames(players);
    const { step, buzzedBy, opening } = view;
    const isBanned = view.banned.includes(you);
    const isFirst = step === 'buzzed' && buzzedBy === you;

    const status = () => {
        if (view.correct) return <PointWinners correct={view.correct} players={players} />;
        // The glow says enough.
        if (isFirst) return null;
        if (buzzedBy !== null) {
            return <p className={styles.hint}>{t('play.otherBuzzed', { name: names([buzzedBy]) })}</p>;
        }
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

function AnswerPanel({ view, round, players, act }: Props & { round: Round }) {
    const t = useGameTexts();
    const { step, ownAnswer, ownDraft, correct } = view;
    if (step === 'answering' && !ownAnswer) {
        return (
            <AnswerForm
                answerType={round.answerType}
                draft={ownDraft}
                onDraft={(answer) => act({ type: 'draft', answer })}
                onLogIn={(answer) => act({ type: 'answer', answer })}
            />
        );
    }
    return (
        <>
            <p className={`${styles.ownAnswer} bm-own-answer`}>
                {ownAnswer
                    ? t('play.loggedIn', { answer: formatGiven(ownAnswer, round.answerType) })
                    : t('play.noAnswer')}
            </p>
            {correct ? (
                <PointWinners correct={correct} players={players} />
            ) : (
                <p className={styles.hint}>
                    {step === 'answering' ? t('play.waitForOthers') : t('play.judging')}
                </p>
            )}
        </>
    );
}
