import { useState, type ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { HostRoundProps } from '@/presentation/gameModules/gameUi.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { Notice } from '@/presentation/widgets/Notice.tsx';
import { answerColor } from '@/presentation/widgets/answerColor.ts';
import { ToggleChip } from '@/presentation/widgets/Choices.tsx';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { ConfirmDialog } from '@/presentation/widgets/Popup.tsx';
import { acceptedRange } from '@/domain/numbers/tolerance.ts';
import { filledAnswers } from '../logic/editing.ts';
import { totalPoints, type HostAction, type RoundState } from '../logic/round.ts';
import { hasBuzzer, type Game, type Round } from '../logic/schema.ts';
import { collectsAnswers, resolveSettings } from '../logic/settings.ts';
import { judgeGuess, toleranceAt } from '../logic/stepRounds.ts';
import { AnswerPreviews } from './AnswerPreviews.tsx';
import { AnswerBoard } from './AnswerBoard.tsx';
import { colorOf, useAnswerFormat } from './formatAnswer.ts';
import { FieldControls, HostField } from './HostField.tsx';
import { HintBoard, HintStatus } from './HintBoard.tsx';
import { HostImage } from './HostImage.tsx';
import { HostLists } from './HostLists.tsx';
import { ListControls, StartControls } from './ListControls.tsx';
import { HostMap } from './HostMap.tsx';
import { OrderOverview } from './OrderBoard.tsx';
import { OrderControls } from './OrderControls.tsx';
import { OrderTable } from './OrderTable.tsx';
import { PointWinners } from './PointWinners.tsx';
import { Question } from './Question.tsx';
import styles from './Round.module.css';
import { SolutionBanner } from './SolutionBanner.tsx';
import { GuessForm, StepControls } from './StepControls.tsx';
import { useGameTexts } from './texts.ts';
import { TimerControls } from './TimerControls.tsx';
import { ToleranceBoard } from './ToleranceBoard.tsx';

type Props = HostRoundProps<Game, RoundState, HostAction>;
type StepProps = Props & { round: Round };

export function HostRound(props: Props) {
    const t = useGameTexts();
    const { game, roundIndex, state, assets, hostNow, act } = props;
    const [isReopening, setIsReopening] = useState(false);
    const round = game.rounds[roundIndex];
    if (!round) return null;
    const { step } = state;
    const isBuzzer = hasBuzzer(round.answerType);
    const isSolved = step === 'solution' || step === 'finished';
    const { answerType } = round;
    const reopen = () => {
        act({ type: 'reopen' });
        setIsReopening(false);
    };
    const main = (
        <>
            <Question
                round={round}
                game={game}
                clips={state.clips}
                covered={state.covered}
                removals={state.removals}
                assets={assets}
                hostNow={hostNow}
                isSolved={isSolved}
                control={{
                    command: (id, command) => act({ type: 'clip', id, command }),
                    seek: (id, position) => act({ type: 'seek', id, position }),
                    forward: (id) => act({ type: 'forward', id }),
                    cover: (id, covered) => act({ type: 'setCovered', id, covered }),
                }}
            />
            {answerType.type === 'tolerance' && (
                <ToleranceBoard
                    answerType={answerType}
                    state={state}
                    players={props.players}
                    solution={isSolved ? (round.answer ?? null) : null}
                    hostNow={hostNow}
                />
            )}
            {answerType.type === 'hints' && (
                <HintBoard answerType={answerType} state={state} assets={assets} isSolved={isSolved} isHost />
            )}
            {answerType.type === 'order' &&
                (step === 'answering' ? (
                    <OrderOverview answerType={answerType} assets={assets} phase="open" />
                ) : (
                    <OrderTable
                        answerType={answerType}
                        orders={state.answers}
                        hidden={Object.keys(state.answers).filter((id) => !state.shown.includes(id))}
                        revealed={state.revealed}
                        isSolved={isSolved}
                        isHost
                        players={props.players}
                        assets={assets}
                        onReveal={step === 'closed' ? (index) => act({ type: 'reveal', index }) : undefined}
                    />
                ))}
            {answerType.type === 'field' && (
                <HostField
                    answerType={answerType}
                    state={state}
                    players={props.players}
                    assets={assets}
                    hostNow={hostNow}
                    act={act}
                />
            )}
            {answerType.type === 'nameMany' && (
                <HostLists
                    round={round}
                    state={state}
                    players={props.players}
                    isSolved={isSolved}
                    act={act}
                />
            )}
            <AnswerBoard round={round} isSolved={isSolved} ticked={state.ticked} />
            {isSolved && <SolutionBanner answer={round.answer} answerType={answerType} />}
        </>
    );
    return (
        <>
            <GameStage
                main={
                    answerType.type === 'map' ? (
                        <HostMap
                            round={round}
                            answerType={answerType}
                            state={state}
                            players={props.players}
                            isSolved={isSolved}
                        >
                            {main}
                        </HostMap>
                    ) : answerType.type === 'imagePin' ? (
                        <HostImage
                            round={round}
                            answerType={answerType}
                            state={state}
                            players={props.players}
                            assets={assets}
                            isSolved={isSolved}
                        >
                            {main}
                        </HostImage>
                    ) : (
                        main
                    )
                }
                hostButtons={<EndRound {...props} round={round} isDisabled={isSolved} />}
                side={
                    <>
                        <SolutionCard {...props} round={round} />
                        {step === 'finished' ? (
                            <PointWinners points={totalPoints(state)} players={props.players} />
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
                        <>
                            <Button
                                disabled={step !== 'closed' || state.revealed.length > 0}
                                onClick={() => (state.shown.length > 0 ? setIsReopening(true) : reopen())}
                            >
                                {t('host.reopen')}
                            </Button>
                            <Button
                                disabled={step !== 'answering' || Object.keys(state.answers).length === 0}
                                onClick={() => act({ type: 'free', playerIds: Object.keys(state.answers) })}
                            >
                                {t('host.freeAll')}
                            </Button>
                        </>
                    )
                }
            />
            {isReopening && (
                <ConfirmDialog
                    title={t('host.reopenQuestion')}
                    text={t('host.reopenText')}
                    confirmLabel={t('host.reopen')}
                    onConfirm={reopen}
                    onCancel={() => setIsReopening(false)}
                />
            )}
        </>
    );
}

/** Asks first, as a single wrong click would ruin the round. */
function EndRound({ round, state, players, act, isDisabled }: StepProps & { isDisabled: boolean }) {
    const t = useGameTexts();
    const names = useNames(players);
    const [isAsking, setIsAsking] = useState(false);
    // This is the normal end of such a round, and not a way out.
    const isMulti = round.answerType.type === 'multibuzzer';
    const hasGivenPoints = state.pointChanges.length > 0;
    const answered = players.map(({ id }) => id).filter((id) => state.answers[id]);
    return (
        <>
            <Button icon="stop" disabled={isDisabled} onClick={() => setIsAsking(true)}>
                {isMulti ? t('host.closeRound') : t('host.endRound')}
            </Button>
            {isAsking && (
                <ConfirmDialog
                    title={isMulti ? t('host.closeRoundQuestion') : t('host.endRoundQuestion')}
                    text={
                        isMulti
                            ? t('host.closeRoundText')
                            : hasGivenPoints
                              ? t('host.endRoundTextKeep')
                              : t('host.endRoundText')
                    }
                    confirmLabel={
                        isMulti || hasGivenPoints ? t('host.closeRound') : t('host.endRoundConfirm')
                    }
                    confirmLook={isMulti ? 'primary' : 'wrong'}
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

function SolutionCard(props: StepProps) {
    const { round, assets, state } = props;
    const { answer, answerType } = round;
    const t = useGameTexts();
    const format = useAnswerFormat();
    const color = colorOf(round.answer, round.answerType);
    const isList = round.answerType.type === 'multibuzzer';
    // Every cell already shows its solution.
    const isField = round.answerType.type === 'field';
    if (isField && !round.answerHint?.trim() && !round.answerMedia?.length) return null;
    return (
        <section className={`${styles.card} bm-host-solution`} aria-label={t('host.solution')}>
            {isField ? null : isList ? (
                <TickList {...props} />
            ) : (
                <p className={styles.cardText} {...answerColor(color)}>
                    <Icon name="check" />
                    <span>{format.solution(round)}</span>
                </p>
            )}
            {answerType.type === 'tolerance' && typeof answer === 'number' && state.step !== 'finished' && (
                <p className={styles.cardHint}>
                    {t('tolerance.accepted', {
                        range: format.range(
                            acceptedRange(answer, toleranceAt(answerType, state.steps)),
                            answerType,
                        ),
                    })}
                </p>
            )}
            {answerType.type === 'nameMany' && !answerType.isComplete && (
                <p className={styles.cardHint}>{t('list.incompleteHint')}</p>
            )}
            {round.answerHint?.trim() && <p className={styles.cardHint}>{round.answerHint}</p>}
            <AnswerPreviews media={round.answerMedia ?? []} assets={assets} />
        </section>
    );
}

/** The correct answers of a multibuzzer. While someone is answering, ticking one off also judges the answer. */
function TickList({ round, state, act }: StepProps) {
    const t = useGameTexts();
    const { answer } = round;
    if (!Array.isArray(answer) || filledAnswers(answer).length === 0) return null;
    const isAnswering = state.step === 'buzzed';
    return (
        <div className={`${styles.tickList} bm-tick-list`}>
            {state.step !== 'finished' && (
                <p className={styles.hint}>{isAnswering ? t('host.tickHint') : t('host.tickOnlyHint')}</p>
            )}
            {answer.map(
                (text, answerIndex) =>
                    text.trim() && (
                        <ToggleChip
                            key={answerIndex}
                            icon="check"
                            label={text}
                            checked={state.ticked.includes(answerIndex)}
                            onChange={(ticked) =>
                                act(
                                    isAnswering && ticked
                                        ? { type: 'judgeBuzz', correct: true, answerIndex }
                                        : { type: 'tick', answerIndex, ticked },
                                )
                            }
                        />
                    ),
            )}
        </div>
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

function BuzzerControls(props: StepProps) {
    const t = useGameTexts();
    const { game, round, state, players, act, hostNow } = props;
    const names = useNames(players);
    const isHints = round.answerType.type === 'hints';
    const hintStatus = isHints && <HintStatus state={state} hostNow={hostNow} />;

    if (state.step === 'buzzed' && state.buzzedBy !== null) {
        return (
            <Panel title={t('host.buzzed', { name: names([state.buzzedBy]) })}>
                {hintStatus}
                <TimerControls
                    settings={resolveSettings(game, round.answerType).timer}
                    timer={state.timer}
                    hostNow={hostNow}
                    act={act}
                />
                {round.answerType.type === 'tolerance' ? (
                    <GuessForm
                        key={state.opening}
                        answerType={round.answerType}
                        judge={(value) => judgeGuess(round, state.steps, value)}
                        act={act}
                    />
                ) : (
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
                )}
            </Panel>
        );
    }
    const connected = players.filter((player) => player.connected);
    const canSomeoneBuzz = connected.some(({ id }) => !state.banned.includes(id));
    const isSomeoneWaiting = connected.some(({ id }) => state.waiting.includes(id));
    const status = (
        <p className={canSomeoneBuzz || isSomeoneWaiting ? styles.hint : styles.status}>
            {state.isLocked
                ? t('hints.startHint')
                : canSomeoneBuzz
                  ? t('host.waitForBuzz')
                  : isSomeoneWaiting
                    ? t('host.allWaiting')
                    : t('host.nobodyLeft')}
        </p>
    );
    return state.steps ? (
        <section className={`${styles.panel} bm-host-panel`}>
            {status}
            {hintStatus}
            <StepControls
                steps={state.steps}
                isLocked={state.isLocked}
                startLabel={t(isHints ? 'hints.showFirst' : 'tolerance.startGrowth')}
                nextLabel={t(isHints ? 'hints.next' : 'tolerance.next')}
                act={act}
            />
        </section>
    ) : (
        status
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
    const { game, round, state, players, act, hostNow } = props;
    const { step, answers } = state;

    const { timer } = resolveSettings(game, round.answerType);
    if (state.isLocked) {
        return (
            <Panel title={t('list.locked')}>
                <StartControls seconds={timer.seconds} act={act} />
            </Panel>
        );
    }
    if (step === 'answering') {
        const connected = players.filter((player) => player.connected);
        const missing = connected.filter(({ id }) => !answers[id]);
        const areAllDone = missing.length === 0;
        return (
            <Panel
                title={
                    collectsAnswers(timer)
                        ? t('list.open')
                        : areAllDone
                          ? t('host.allAnswered')
                          : t('host.missingAnswers', {
                                answered: connected.length - missing.length,
                                count: connected.length,
                            })
                }
            >
                <TimerControls settings={timer} timer={state.timer} hostNow={hostNow} act={act} />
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
    if (step === 'closed' && round.answerType.type === 'order') {
        return (
            <Panel title={t('host.closed')}>
                <OrderControls answerType={round.answerType} state={state} act={act} />
            </Panel>
        );
    }
    if (step === 'closed' && round.answerType.type === 'field') {
        return (
            <Panel title={t('host.closed')}>
                <FieldControls answerType={round.answerType} state={state} act={act} />
            </Panel>
        );
    }
    if (step === 'closed' && round.answerType.type === 'nameMany') {
        return (
            <Panel title={t('host.closed')}>
                <ListControls game={game} roundIndex={props.roundIndex} state={state} act={act} />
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
