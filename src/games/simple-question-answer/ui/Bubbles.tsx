import type { ReactNode } from 'react';
import type { HostBubbleProps, PlayerBubbleProps } from '@/presentation/gameModules/gameUi.ts';
import { AnswerBubble } from '@/presentation/widgets/AnswerBubble.tsx';
import { Button } from '@/presentation/widgets/Button.tsx';
import {
    countGiven,
    partsOf,
    revealedSolution,
    type GivenAnswer,
    type HostAction,
    type PlayerView,
    type RoundState,
} from '../logic/round.ts';
import { countParts, type Part } from '../logic/lists.ts';
import { rankAnswers } from '../logic/judging.ts';
import { cellKey } from '../logic/field.ts';
import { hasBuzzer, isCollected, type Game, type Round } from '../logic/schema.ts';
import { colorOf, formatConverted, useAnswerFormat } from './formatAnswer.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';

const isAboutDistance = ({ answerType }: Round) =>
    answerType.type === 'estimation' || answerType.type === 'color';

/** For a pin, the distance says more than its coordinates. Before the solution, there is none. */
function usePinText() {
    const t = useGameTexts();
    const format = useAnswerFormat();
    return (round: Round, answer: GivenAnswer, isSolved: boolean) => {
        if (round.answerType.type !== 'map' && round.answerType.type !== 'imagePin') return null;
        const [ranked] = isSolved ? rankAnswers(round, { player: answer }) : [];
        return ranked ? format.difference(ranked.difference, round.answerType) : t('play.pinPlaced');
    };
}

/** How far an answer is off, and what it is in the unit of the solution. */
function Distance({ round, answer }: { round: Round; answer: GivenAnswer }) {
    const t = useGameTexts();
    const format = useAnswerFormat();
    const [ranked] = rankAnswers(round, { player: answer });
    if (!ranked) return null;
    const { converted, difference } = ranked;
    return (
        <>
            {converted !== null && (
                <span>{t('play.converted', { value: formatConverted(converted, round.answerType) })}</span>
            )}
            <span>{format.difference(difference, round.answerType)}</span>
        </>
    );
}

/** How many parts of an answer are right, as the texts themselves are on the board. */
function CountBubble({ parts, controls }: { parts: readonly Part[]; controls?: ReactNode }) {
    const t = useGameTexts();
    const { right, wrong } = countParts(parts);
    const open = parts.filter(({ result }) => result === 'open').length;
    return (
        <AnswerBubble
            state="shown"
            text={t('list.right', { count: right })}
            details={
                wrong + open > 0 && (
                    <span>
                        {[
                            ...(wrong > 0 ? [t('list.wrong', { count: wrong })] : []),
                            ...(open > 0 ? [t('list.undecided', { count: open })] : []),
                        ].join(', ')}
                    </span>
                )
            }
            controls={controls}
        />
    );
}

/** What someone has written in the cell that everyone sees in large. */
function CellBubble({
    text,
    part,
    isHidden = false,
    controls,
}: {
    text: string | undefined;
    part: Part | undefined;
    /** Only the host sees it until now. */
    isHidden?: boolean;
    controls?: ReactNode;
}) {
    const t = useGameTexts();
    return text ? (
        <AnswerBubble
            state={isHidden ? 'hidden' : 'shown'}
            text={text}
            isCorrect={part?.result === 'right'}
            isWrong={part?.result === 'wrong'}
            controls={controls}
        />
    ) : (
        <AnswerBubble state="empty" text={t('field.nothing')} controls={controls} />
    );
}

export function PlayerBubble({ game, roundIndex, player, view }: PlayerBubbleProps<Game, PlayerView>) {
    const t = useGameTexts();
    const format = useAnswerFormat();
    const pinText = usePinText();
    const round = game.rounds[roundIndex];
    if (!round || hasBuzzer(round.answerType)) return null;
    // The table shows all of them.
    if (round.answerType.type === 'order' && view.step !== 'answering') return null;
    if (round.answerType.type === 'field' && view.opened !== null) {
        const answer = view.shown[player.id];
        if (!view.shownCells.includes(view.opened)) return <AnswerBubble state="empty" />;
        return (
            <CellBubble
                text={answer && 'cells' in answer ? answer.cells[view.opened] : undefined}
                part={view.parts[player.id]?.[view.opened]}
            />
        );
    }
    if (isCollected(round.answerType)) {
        const parts = view.parts[player.id];
        if (parts) return <CountBubble parts={parts} />;
        return view.isLocked ? (
            <AnswerBubble state="empty" />
        ) : (
            <AnswerBubble state="count" text={String(view.counts[player.id] ?? 0)} />
        );
    }
    const solution = revealedSolution(round, view);
    const shown = view.shown[player.id];
    if (shown) {
        return (
            <AnswerBubble
                state="shown"
                text={pinText(round, shown, solution !== null) ?? format.given(shown, round.answerType)}
                color={colorOf(shown, round.answerType)}
                isCorrect={view.correct?.includes(player.id) ?? false}
                details={
                    // The solution of the host counts, just like for everything else.
                    isAboutDistance(round) &&
                    solution !== null && <Distance round={{ ...round, answer: solution }} answer={shown} />
                }
            />
        );
    }
    if (view.answered.includes(player.id)) return <AnswerBubble state="blank" text={t('play.hidden')} />;
    return view.solution === null ? (
        <AnswerBubble state="empty" />
    ) : (
        <AnswerBubble state="empty" text={t('play.nothing')} />
    );
}

export function HostBubble({
    game,
    roundIndex,
    player,
    state,
    act,
}: HostBubbleProps<Game, RoundState, HostAction>) {
    const t = useGameTexts();
    const format = useAnswerFormat();
    const pinText = usePinText();
    const round = game.rounds[roundIndex];
    if (!round || hasBuzzer(round.answerType)) return null;
    const { step } = state;
    const { id, name } = player;
    const logged = state.answers[id];
    const answer = logged ?? state.drafts[id];
    const getsPoint = state.correct.includes(id);
    const isShown = state.shown.includes(id);

    const controls = () => {
        if (step === 'closed' && logged) {
            return (
                <Button
                    disabled={isShown}
                    aria-label={t('host.revealOne', { name })}
                    onClick={() => act({ type: 'showAnswer', playerId: id })}
                >
                    {isShown ? t('host.revealed') : t('host.reveal')}
                </Button>
            );
        }
        if (step === 'solution') {
            return (
                <Button
                    look={getsPoint ? 'correct' : 'normal'}
                    icon={getsPoint ? 'check' : 'close'}
                    aria-label={t('host.pointFor', { name })}
                    aria-pressed={getsPoint}
                    onClick={() => act({ type: 'mark', playerId: id, correct: !getsPoint })}
                >
                    {getsPoint ? t('host.point') : t('host.noPoint')}
                </Button>
            );
        }
        // Keeps the space for the buttons that come later.
        return null;
    };

    const { answerType } = round;
    if (answerType.type === 'field' && !state.isLocked && step !== 'answering') {
        const parts = answer ? partsOf(round, answer, state) : [];
        if (state.opened === null) return <CountBubble parts={parts} controls={null} />;
        const text = answer && 'cells' in answer ? answer.cells[state.opened] : undefined;
        const part = parts[state.opened];
        const isRight = part?.result === 'right';
        return (
            <CellBubble
                text={text}
                part={part}
                isHidden={!state.shownCells.includes(state.opened)}
                controls={
                    text ? (
                        <Button
                            look={isRight ? 'correct' : 'wrong'}
                            icon={isRight ? 'check' : 'close'}
                            aria-label={t('field.rightFor', { name })}
                            aria-pressed={isRight}
                            onClick={() =>
                                act({
                                    type: 'judgeText',
                                    key: cellKey(state.opened ?? 0, text),
                                    verdict: !isRight,
                                })
                            }
                        >
                            {t(isRight ? 'list.isRight' : 'list.isWrong')}
                        </Button>
                    ) : null
                }
            />
        );
    }
    if (isCollected(answerType)) {
        const parts = answer ? partsOf(round, answer, state) : [];
        const reveal =
            step === 'closed' && logged ? (
                <Button
                    disabled={isShown}
                    aria-label={t('host.revealOne', { name })}
                    onClick={() => act({ type: 'showAnswer', playerId: id })}
                >
                    {isShown ? t('host.revealed') : t('host.reveal')}
                </Button>
            ) : null;
        if (state.isLocked) return <AnswerBubble state="empty" controls={null} />;
        if (isShown) return <CountBubble parts={parts} controls={reveal} />;
        return (
            <AnswerBubble
                state="count"
                text={String(countGiven(answer))}
                details={<span>{t('list.right', { count: countParts(parts).right })}</span>}
                controls={reveal}
            />
        );
    }
    if (round.answerType.type === 'order' && step !== 'answering') {
        // The table shows all of them, and needs the space.
        return step === 'closed' ? <div className={styles.reveal}>{controls()}</div> : null;
    }
    return (
        <AnswerBubble
            state={!answer ? 'empty' : !logged ? 'draft' : isShown ? 'shown' : 'hidden'}
            text={
                answer
                    ? (pinText(round, answer, true) ?? format.given(answer, round.answerType))
                    : step === 'answering'
                      ? undefined
                      : t('play.nothing')
            }
            color={colorOf(answer, round.answerType)}
            isCorrect={getsPoint}
            details={answer && isAboutDistance(round) && <Distance round={round} answer={answer} />}
            controls={controls()}
        />
    );
}
