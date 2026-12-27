import { useState, type ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { HostRoundProps } from '@/presentation/gameModules/gameUi.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { Countdown } from '@/presentation/widgets/Countdown.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { Notice } from '@/presentation/widgets/Notice.tsx';
import { ConfirmDialog } from '@/presentation/widgets/Popup.tsx';
import type { HostAction, RoundState } from '../logic/round.ts';
import type { Game, Round } from '../logic/schema.ts';
import { formatSolution } from './formatAnswer.ts';
import { PointWinners } from './PointWinners.tsx';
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
    const { step } = state;
    const isBuzzer = round.answerType.type === 'buzzer';
    const isSolved = step === 'solution' || step === 'finished';
    return (
        <GameStage
            main={
                <>
                    <Question
                        round={round}
                        clips={state.clips}
                        assets={assets}
                        hostNow={hostNow}
                        isSolved={isSolved}
                        onClipCommand={(id, command) => act({ type: 'clip', id, command })}
                    />
                    {isSolved && <SolutionBanner answer={round.answer} answerType={round.answerType} />}
                </>
            }
            hostButtons={<EndRound {...props} isDisabled={isSolved} />}
            side={
                <>
                    <SolutionCard round={round} />
                    {step === 'finished' ? (
                        <PointWinners correct={state.correct} players={props.players} />
                    ) : isBuzzer ? (
                        <BuzzerControls {...props} round={round} />
                    ) : (
                        <AnswerControls {...props} round={round} />
                    )}
                </>
            }
            editControls={(player) =>
                isBuzzer ? (
                    <BanControl {...props} player={player} />
                ) : (
                    <Button
                        disabled={step !== 'answering' || !state.answers[player.id]}
                        aria-label={t('host.freeOne', { name: player.name })}
                        onClick={() => act({ type: 'free', playerIds: [player.id] })}
                    >
                        {t('host.free')}
                    </Button>
                )
            }
            editFooter={
                !isBuzzer && (
                    <Button
                        disabled={step !== 'answering' || Object.keys(state.answers).length === 0}
                        onClick={() => act({ type: 'free', playerIds: Object.keys(state.answers) })}
                    >
                        {t('host.freeAll')}
                    </Button>
                )
            }
        />
    );
}

/** Asks first, as a single wrong click would ruin the round. */
function EndRound({ state, players, act, isDisabled }: Props & { isDisabled: boolean }) {
    const t = useGameTexts();
    const names = useNames(players);
    const [isAsking, setIsAsking] = useState(false);
    const answered = players.map(({ id }) => id).filter((id) => state.answers[id]);
    return (
        <>
            <Button disabled={isDisabled} onClick={() => setIsAsking(true)}>
                {t('host.endRound')}
            </Button>
            {isAsking && (
                <ConfirmDialog
                    title={t('host.endRoundQuestion')}
                    text={t('host.endRoundText')}
                    confirmLabel={t('host.endRoundConfirm')}
                    confirmLook="wrong"
                    onConfirm={() => {
                        act({ type: 'endRound' });
                        setIsAsking(false);
                    }}
                    onCancel={() => setIsAsking(false)}
                >
                    {answered.length > 0 && (
                        <Notice tone="warning">
                            {t('host.endRoundAnswers', { names: names(answered), count: answered.length })}
                        </Notice>
                    )}
                </ConfirmDialog>
            )}
        </>
    );
}

function SolutionCard({ round }: { round: Round }) {
    const t = useGameTexts();
    return (
        <section className={`${styles.card} bm-host-solution`} aria-label={t('host.solution')}>
            <p className={styles.cardText}>{formatSolution(round)}</p>
            {round.answerHint?.trim() && <p className={styles.cardHint}>{round.answerHint}</p>}
        </section>
    );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className={`${styles.panel} bm-host-panel`}>
            <p className={styles.status} role="status">
                {title}
            </p>
            {children}
        </section>
    );
}

function Timer({ state, hostNow, act }: Props) {
    const t = useGameTexts();
    return (
        <>
            <Button icon="clock" onClick={() => act({ type: 'startTimer' })}>
                {state.timerSince === null ? t('host.startTimer') : t('host.restartTimer')}
            </Button>
            <Countdown since={state.timerSince} hostNow={hostNow} />
        </>
    );
}

function BuzzerControls(props: StepProps) {
    const t = useGameTexts();
    const { state, players, act } = props;
    const names = useNames(players);

    if (state.step === 'buzzed' && state.buzzedBy !== null) {
        return (
            <Panel title={t('host.buzzed', { name: names([state.buzzedBy]) })}>
                <Timer {...props} />
                <div className={styles.buttons}>
                    <Button
                        look="wrong"
                        size="large"
                        icon="close"
                        onClick={() => act({ type: 'judgeBuzz', correct: false })}
                    >
                        {t('host.wrong')}
                    </Button>
                    <Button
                        look="correct"
                        size="large"
                        icon="check"
                        onClick={() => act({ type: 'judgeBuzz', correct: true })}
                    >
                        {t('host.correct')}
                    </Button>
                </div>
            </Panel>
        );
    }
    const canSomeoneBuzz = players.some(({ id, connected }) => connected && !state.banned.includes(id));
    return (
        <p className={canSomeoneBuzz ? styles.hint : styles.status}>
            {canSomeoneBuzz ? t('host.waitForBuzz') : t('host.nobodyLeft')}
        </p>
    );
}

function BanControl({ state, act, player }: Props & { player: PlayerInfo }) {
    const t = useGameTexts();
    const { step } = state;
    const isBanned = state.banned.includes(player.id);
    return (
        <Button
            disabled={step !== 'answering' && step !== 'buzzed'}
            aria-label={t(isBanned ? 'host.unbanOne' : 'host.banOne', { name: player.name })}
            onClick={() => act({ type: 'setBanned', playerId: player.id, banned: !isBanned })}
        >
            {isBanned ? t('host.unban') : t('host.ban')}
        </Button>
    );
}

function AnswerControls(props: StepProps) {
    const t = useGameTexts();
    const { round, state, players, act } = props;
    const { step, answers } = state;

    if (step === 'answering') {
        const connected = players.filter((player) => player.connected);
        const missing = connected.filter(({ id }) => !answers[id]);
        const areAllDone = missing.length === 0;
        return (
            <Panel
                title={
                    areAllDone
                        ? t('host.allAnswered')
                        : t('host.missingAnswers', {
                              answered: connected.length - missing.length,
                              count: connected.length,
                          })
                }
            >
                <Timer {...props} />
                <Button
                    look={areAllDone ? 'primary' : 'normal'}
                    size="large"
                    onClick={() => act({ type: 'closeAnswering' })}
                >
                    {t('host.close')}
                </Button>
            </Panel>
        );
    }
    if (step === 'closed') {
        return (
            <Panel title={t('host.closed')}>
                <p className={styles.hint}>{t('host.revealHint')}</p>
                <Button look="primary" size="large" onClick={() => act({ type: 'showSolution' })}>
                    {t('host.showSolution')}
                </Button>
            </Panel>
        );
    }
    return (
        <Panel title={t('host.whoGetsPoint')}>
            <p className={styles.hint}>
                {round.answerType.type === 'input' ? t('host.judgeInput') : t('host.judgeEstimation')}
            </p>
            <Button look="primary" size="large" onClick={() => act({ type: 'confirm' })}>
                {t('host.confirm')}
            </Button>
        </Panel>
    );
}
