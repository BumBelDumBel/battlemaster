import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Button, IconButton } from '@/presentation/widgets/Button.tsx';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import { finishCells } from '../logic/field.ts';
import { MAX_ANSWER_LENGTH, type GivenAnswer } from '../logic/round.ts';
import type { FieldType, Round } from '../logic/schema.ts';
import { collectsAnswers, resolveSettings } from '../logic/settings.ts';
import { CellSolution, FieldGrid, LargeCell, OpenedCell } from './FieldBoard.tsx';
import styles from './FieldBoard.module.css';
import { PlayerStage, type PlayerProps } from './PlayerStage.tsx';
import { PointWinners } from '@/presentation/widgets/PointWinners.tsx';
import roundStyles from './Round.module.css';
import { useGameTexts } from './texts.ts';
import { useAnswerDraft } from './useAnswerDraft.ts';

interface PlayerFieldRoundProps extends PlayerProps {
    round: Round;
    answerType: FieldType;
}

const textsOf = (answer: GivenAnswer | null | undefined, { cells }: FieldType): readonly string[] =>
    answer && 'cells' in answer ? answer.cells : cells.map(() => '');

/** Everyone answers as many cells as possible. Afterwards, the host reveals one after another. */
export function PlayerFieldRound(props: PlayerFieldRoundProps) {
    const { game, answerType, view, you, players, assets, hostNow, act } = props;
    const t = useGameTexts();
    const { timer } = resolveSettings(game, answerType);
    const canType = view.step === 'answering' && !view.isLocked && !view.ownAnswer;
    const [texts, setTexts] = useState(() => textsOf(view.ownDraft, answerType));
    const [couldType, setCouldType] = useState(canType);
    if (couldType !== canType) {
        setCouldType(canType);
        // The host might have opened answering again.
        if (canType) setTexts(textsOf(view.ownDraft, answerType));
    }

    const board = () => {
        if (canType) {
            return <TypingBoard answerType={answerType} assets={assets} texts={texts} onChange={setTexts} />;
        }
        const opened = view.opened === null ? undefined : answerType.cells[view.opened];
        if (opened && view.opened !== null) {
            return (
                <OpenedCell
                    key={view.opened}
                    cell={opened}
                    index={view.opened}
                    isRevealed={view.revealed.includes(view.opened)}
                    assets={assets}
                    clips={view.clips}
                    hostNow={hostNow}
                />
            );
        }
        const own = textsOf(view.ownAnswer, answerType);
        const revealed = view.solution === null ? view.revealed : answerType.cells.map((_, index) => index);
        return (
            <FieldGrid
                answerType={answerType}
                assets={assets}
                isCovered={view.isLocked}
                revealed={revealed}
                // No answer is not right either.
                resultOf={(index) =>
                    !revealed.includes(index)
                        ? undefined
                        : view.parts[you]?.[index]?.result === 'right'
                          ? 'right'
                          : 'wrong'
                }
            >
                {(cell, index) =>
                    !view.isLocked && (
                        <>
                            <p className={styles.own} data-result={view.parts[you]?.[index]?.result}>
                                {own[index]}
                            </p>
                            {revealed.includes(index) && <CellSolution cell={cell} />}
                        </>
                    )
                }
            </FieldGrid>
        );
    };

    const status = () => {
        if (view.points) return <PointWinners points={view.points} players={players} />;
        if (view.isLocked) return <p className={roundStyles.hint}>{t('list.waitForStart')}</p>;
        return (
            <div className={`${roundStyles.ownAnswer} bm-own-answer`}>
                <p>{t('field.given', { count: view.counts[you] ?? 0 })}</p>
                <p className={roundStyles.hint}>
                    {t(view.step === 'answering' ? 'play.waitForOthers' : 'play.judging')}
                </p>
            </div>
        );
    };

    return (
        <PlayerStage
            {...props}
            board={board()}
            panel={
                canType ? (
                    <FieldForm
                        texts={texts}
                        draft={view.ownDraft}
                        onDraft={(answer) => act({ type: 'draft', answer })}
                        onLogIn={
                            collectsAnswers(timer) ? undefined : (answer) => act({ type: 'answer', answer })
                        }
                    />
                ) : (
                    <div role="status">{status()}</div>
                )
            }
        />
    );
}

interface TypingBoardProps {
    answerType: FieldType;
    assets: PlayerProps['assets'];
    texts: readonly string[];
    onChange(texts: readonly string[]): void;
}

/** The grid, or a single cell that only this player sees in large. The keyboard works the same in both. */
function TypingBoard({ answerType, assets, texts, onChange }: TypingBoardProps) {
    const t = useGameTexts();
    const { cells } = answerType;
    const [focused, setFocused] = useState(0);
    const [isLarge, setIsLarge] = useState(false);
    const board = useRef<HTMLDivElement>(null);

    // Changing between both replaces the fields.
    useEffect(() => {
        board.current?.querySelectorAll('input')[isLarge ? 0 : focused]?.focus();
    }, [focused, isLarge]);

    const onKeyDown = (event: KeyboardEvent, index: number) => {
        const { key, shiftKey } = event;
        // Characters that are still being composed.
        if (event.nativeEvent.isComposing) return;
        if (key === 'Escape' && isLarge) {
            event.preventDefault();
            setIsLarge(false);
        } else if (key === 'Tab') {
            // From the last one to the first one, and back. Most browsers keep Ctrl+Tab for themselves.
            event.preventDefault();
            const change = shiftKey || event.ctrlKey ? -1 : 1;
            setFocused((index + change + cells.length) % cells.length);
        } else if (key === 'Enter') {
            event.preventDefault();
            const next = index + (shiftKey ? -1 : 1);
            if (cells[next]) setFocused(next);
        }
    };
    const field = (index: number) => (
        <TextField
            key={index}
            label={t('field.answer', { number: index + 1 })}
            hidesLabel
            placeholder={t('field.answerPlaceholder')}
            maxLength={MAX_ANSWER_LENGTH}
            spellCheck={false}
            value={texts[index] ?? ''}
            onChange={(text) => onChange(texts.with(index, text))}
            onFocus={() => setFocused(index)}
            onKeyDown={(event) => onKeyDown(event, index)}
        />
    );
    const enlarged = isLarge ? cells[focused] : undefined;
    return (
        <div ref={board} className={styles.board}>
            {enlarged ? (
                <LargeCell cell={enlarged} index={focused} assets={assets}>
                    <div className={styles.largeRow}>
                        <IconButton
                            icon="back"
                            label={t('field.previous')}
                            disabled={focused === 0}
                            tabIndex={-1}
                            onClick={() => setFocused(focused - 1)}
                        />
                        {field(focused)}
                        <IconButton
                            icon="next"
                            label={t('field.next')}
                            disabled={focused === cells.length - 1}
                            tabIndex={-1}
                            onClick={() => setFocused(focused + 1)}
                        />
                        <Button tabIndex={-1} onClick={() => setIsLarge(false)}>
                            {t('field.back')}
                        </Button>
                    </div>
                </LargeCell>
            ) : (
                <FieldGrid
                    answerType={answerType}
                    assets={assets}
                    actionOf={(index) => ({
                        label: t('field.enlarge', { number: index + 1 }),
                        onClick: () => {
                            setFocused(index);
                            setIsLarge(true);
                        },
                    })}
                >
                    {(_, index) => field(index)}
                </FieldGrid>
            )}
        </div>
    );
}

interface FieldFormProps {
    texts: readonly string[];
    /** What the host knows. */
    draft: GivenAnswer | null;
    onDraft(answer: GivenAnswer | null): void;
    /** Missing if the timer decides when it is over. */
    onLogIn: ((answer: GivenAnswer) => void) | undefined;
}

/** Only exists as long as something can be typed, so that nothing is sent afterwards. */
function FieldForm({ texts, draft, onDraft, onLogIn }: FieldFormProps) {
    const t = useGameTexts();
    const answer = finishCells(texts) ? { cells: [...texts] } : null;
    useAnswerDraft(answer, draft, onDraft);
    return (
        <div className={roundStyles.timer}>
            <p className={roundStyles.hint}>{t('field.hint')}</p>
            {onLogIn && (
                <Button
                    look="primary"
                    size="large"
                    disabled={!answer}
                    onClick={() => answer && onLogIn(answer)}
                >
                    {t('play.logIn')}
                </Button>
            )}
        </div>
    );
}
