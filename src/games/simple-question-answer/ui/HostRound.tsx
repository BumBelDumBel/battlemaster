import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { HostRoundProps } from '@/presentation/gameModules/gameUi.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { Button, IconButton } from '@/presentation/widgets/Button.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { isBanned, type HostAction, type RoundState } from '../logic/round.ts';
import type { Game, Round } from '../logic/schema.ts';
import { Answers } from './Answers.tsx';
import { formatSolution } from './formatAnswer.ts';
import { PointWinners } from './PlayerRound.tsx';
import { Question } from './Question.tsx';
import styles from './Round.module.css';
import { SolutionBanner } from './SolutionBanner.tsx';
import { useGameTexts } from './texts.ts';

type Props = HostRoundProps<Game, RoundState, HostAction>;
type StepProps = Props & { round: Round };

export function HostRound(props: Props) {
    const t = useGameTexts();
    const { game, roundIndex, state, assets, hostNow, act } = props;
    const round = game.rounds[roundIndex];
    if (!round) return null;
    const isRevealed = state.step === 'revealed';
    return (
        <GameStage
            main={
                <>
                    <Question
                        round={round}
                        clips={state.clips}
                        assets={assets}
                        hostNow={hostNow}
                        onClipCommand={(id, command) => act({ type: 'clip', id, command })}
                    />
                    {isRevealed && <SolutionBanner answer={round.answer} answerType={round.answerType} />}
                </>
            }
            side={
                <>
                    <div className={`${styles.card} bm-host-solution`}>
                        <span className={styles.cardLabel}>{t('host.solution')}</span>
                        <span className={styles.cardText}>{formatSolution(round)}</span>
                        {round.answerHint?.trim() && (
                            <>
                                <span className={styles.cardLabel}>{t('host.hint')}</span>
                                <span className={styles.cardHint}>{round.answerHint}</span>
                            </>
                        )}
                    </div>
                    {isRevealed && <PointWinners correct={state.correct} players={props.players} />}
                    {round.answerType.type === 'buzzer' ? (
                        <BuzzerControls {...props} round={round} />
                    ) : (
                        <AnswerControls {...props} round={round} />
                    )}
                </>
            }
        />
    );
}

function BuzzerControls({ round, state, players, act }: StepProps) {
    const t = useGameTexts();
    const names = useNames(players);

    if (state.step === 'buzzed' && state.buzzedBy !== null) {
        return (
            <>
                <p className={styles.yourTurn} role="status">
                    {t('host.buzzed', { name: names([state.buzzedBy]) })}
                </p>
                <div className={styles.buttons}>
                    <Button
                        look="wrong"
                        size="large"
                        onClick={() => act({ type: 'judgeBuzz', correct: false })}
                    >
                        {t('host.wrong')}
                    </Button>
                    <Button
                        look="correct"
                        size="large"
                        onClick={() => act({ type: 'judgeBuzz', correct: true })}
                    >
                        {t('host.correct')}
                    </Button>
                </div>
            </>
        );
    }
    if (state.step !== 'answering') return null;
    const canSomeoneBuzz = players.some(({ id, connected }) => connected && !isBanned(state, id, round));
    return (
        <>
            <p className={canSomeoneBuzz ? styles.hint : styles.status}>
                {canSomeoneBuzz ? t('host.waitForBuzz') : t('host.nobodyLeft')}
            </p>
            <div className={styles.buttons}>
                <Button onClick={() => act({ type: 'endRound' })}>{t('host.endRound')}</Button>
            </div>
        </>
    );
}

function AnswerControls({ round, state, players, act }: StepProps) {
    const t = useGameTexts();
    const { step, answers, correct } = state;
    const isInput = round.answerType.type === 'input';
    const connected = players.filter((player) => player.connected);
    const missing = connected.filter(({ id }) => !answers[id]);
    const canMark = step === 'judging' && isInput;

    const marks = (player: PlayerInfo, isCorrect: boolean) => (
        <>
            {([true, false] as const).map((value) => (
                <IconButton
                    key={String(value)}
                    className={styles.mark}
                    icon={value ? 'check' : 'close'}
                    label={t(value ? 'host.markCorrect' : 'host.markWrong', { name: player.name })}
                    aria-pressed={isCorrect === value}
                    data-kind={value ? 'correct' : 'wrong'}
                    onClick={() => act({ type: 'mark', playerId: player.id, correct: value })}
                />
            ))}
        </>
    );

    return (
        <>
            <Answers
                round={round}
                players={players}
                answers={answers}
                correct={step === 'answering' ? null : correct}
                verdict={canMark ? marks : undefined}
            />
            {step === 'answering' && (
                <>
                    <p className={missing.length === 0 ? styles.status : styles.hint} role="status">
                        {missing.length === 0
                            ? t('host.allAnswered')
                            : t('host.missingAnswers', {
                                  answered: connected.length - missing.length,
                                  count: connected.length,
                              })}
                    </p>
                    <div className={styles.buttons}>
                        <Button
                            look={missing.length === 0 ? 'primary' : 'normal'}
                            onClick={() => act({ type: 'closeAnswering' })}
                        >
                            {t('host.close')}
                        </Button>
                    </div>
                </>
            )}
            {step === 'judging' && (
                <>
                    <p className={styles.hint}>
                        {isInput ? t('host.judgeInput') : t('host.judgeEstimation')}
                    </p>
                    <div className={styles.buttons}>
                        <Button look="primary" onClick={() => act({ type: 'confirm' })}>
                            {t('host.confirm')}
                        </Button>
                    </div>
                </>
            )}
        </>
    );
}
