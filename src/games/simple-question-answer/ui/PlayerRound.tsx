import type { PlayerRoundProps } from '@/presentation/gameModules/gameUi.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { Buzzer } from '@/presentation/widgets/Buzzer.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import type { PlayerAction, PlayerView } from '../logic/round.ts';
import type { Game, Round } from '../logic/schema.ts';
import { AnswerForm } from './AnswerForm.tsx';
import { Answers } from './Answers.tsx';
import { formatGiven } from './formatAnswer.ts';
import { Question } from './Question.tsx';
import styles from './Round.module.css';
import { SolutionBanner } from './SolutionBanner.tsx';
import { useGameTexts } from './texts.ts';

type Props = PlayerRoundProps<Game, PlayerView, PlayerAction>;

export function PlayerRound(props: Props) {
    const { game, roundIndex, view, assets, hostNow } = props;
    const round = game.rounds[roundIndex];
    if (!round) return null;
    return (
        <GameStage
            main={
                <>
                    <Question round={round} clips={view.clips} assets={assets} hostNow={hostNow} />
                    {view.revealed && (
                        <SolutionBanner answerType={round.answerType} answer={view.revealed.solution} />
                    )}
                </>
            }
            side={
                view.revealed ? (
                    <Revealed {...props} round={round} revealed={view.revealed} />
                ) : round.answerType.type === 'buzzer' ? (
                    <BuzzerPanel {...props} />
                ) : (
                    <AnswerPanel {...props} round={round} />
                )
            }
        />
    );
}

function BuzzerPanel({ view, you, players, act }: Props) {
    const t = useGameTexts();
    const names = useNames(players);
    const { step, buzzedBy, opening, isBanned } = view;
    const isFirst = buzzedBy === you;

    const status = () => {
        if (isFirst) return <p className={`${styles.yourTurn} bm-your-turn`}>{t('play.yourTurn')}</p>;
        if (buzzedBy !== null) {
            return <p className={styles.status}>{t('play.otherBuzzed', { name: names([buzzedBy]) })}</p>;
        }
        return <p className={styles.hint}>{isBanned ? t('play.banned') : t('play.buzzHint')}</p>;
    };

    return (
        <div className={styles.buzzerBox}>
            <Buzzer
                label={t('play.buzz')}
                opening={opening}
                disabled={step !== 'answering' || isBanned}
                isFirst={isFirst}
                onBuzz={() => act({ type: 'buzz', opening })}
            />
            <div role="status">{status()}</div>
        </div>
    );
}

function AnswerPanel({ view, round, act }: Props & { round: Round }) {
    const t = useGameTexts();
    const { step, ownAnswer } = view;
    if (step === 'answering' && !ownAnswer) {
        return (
            <AnswerForm answerType={round.answerType} onLogIn={(answer) => act({ type: 'answer', answer })} />
        );
    }
    return (
        <>
            <p className={styles.status}>
                {ownAnswer
                    ? t('play.loggedIn', { answer: formatGiven(ownAnswer, round.answerType) })
                    : t('play.noAnswer')}
            </p>
            <p className={styles.hint}>
                {step === 'answering' ? t('play.waitForOthers') : t('play.judging')}
            </p>
        </>
    );
}

interface RevealedProps extends Props {
    round: Round;
    revealed: NonNullable<PlayerView['revealed']>;
}

function Revealed({ round, revealed, players }: RevealedProps) {
    return (
        <>
            <PointWinners correct={revealed.correct} players={players} />
            {round.answerType.type !== 'buzzer' && (
                <Answers
                    // The solution of the host counts, just like for everything else.
                    round={{ ...round, answer: revealed.solution }}
                    players={players}
                    answers={revealed.answers}
                    correct={revealed.correct}
                />
            )}
        </>
    );
}

export function PointWinners({
    correct,
    players,
}: {
    correct: readonly string[];
    players: Props['players'];
}) {
    const t = useGameTexts();
    const names = useNames(players);
    return (
        <p className={styles.status} role="status">
            {correct.length === 0
                ? t('play.nobody')
                : t(correct.length === 1 ? 'play.point' : 'play.points', { names: names(correct) })}
        </p>
    );
}
