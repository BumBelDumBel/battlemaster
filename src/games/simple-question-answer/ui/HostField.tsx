import type { CSSProperties } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { avatarColor } from '@/presentation/widgets/avatarColor.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { isSolutionOf, judgeCell, textsInCell } from '../logic/field.ts';
import type { UnknownText } from '../logic/lists.ts';
import type { HostAction, RoundState } from '../logic/round.ts';
import type { FieldType } from '../logic/schema.ts';
import { CellSolution, FieldGrid, OpenedCell } from './FieldBoard.tsx';
import styles from './FieldBoard.module.css';
import roundStyles from './Round.module.css';
import { useGameTexts } from './texts.ts';

interface HostFieldProps {
    answerType: FieldType;
    state: RoundState;
    players: readonly PlayerInfo[];
    assets: AssetSource;
    hostNow(): number;
    act(action: HostAction): void;
}

/** The host always sees all cells with their solutions, and what everyone has written. */
export function HostField({ answerType, state, players, assets, hostNow, act }: HostFieldProps) {
    const t = useGameTexts();
    const { step, opened, revealed, verdicts } = state;
    const cell = opened === null ? undefined : answerType.cells[opened];
    if (cell && opened !== null) {
        return (
            <OpenedCell
                key={opened}
                cell={cell}
                index={opened}
                isRevealed={revealed.includes(opened)}
                assets={assets}
                clips={state.clips}
                hostNow={hostNow}
                control={{
                    command: (id, command) => act({ type: 'clip', id, command }),
                    seek: (id, position) => act({ type: 'seek', id, position }),
                }}
            />
        );
    }
    const answers = { ...state.drafts, ...state.answers };
    const isClosed = step === 'closed';
    return (
        <FieldGrid
            answerType={answerType}
            assets={assets}
            revealed={step === 'finished' ? answerType.cells.map((_, index) => index) : revealed}
            actionOf={(index) =>
                isClosed
                    ? {
                          label: t('field.open', { number: index + 1 }),
                          onClick: () => act({ type: 'openCell', index }),
                      }
                    : undefined
            }
        >
            {(shown, index) => {
                const texts = textsInCell(index, answers);
                const isRight = ({ text }: UnknownText) =>
                    judgeCell(answerType, index, text, verdicts).result === 'right';
                // What the app has recognized does not need any attention.
                const clear = texts.filter((found) => isRight(found) && isSolutionOf(shown, found.text));
                const others = texts.filter((found) => !clear.includes(found));
                return (
                    <>
                        <CellSolution cell={shown} />
                        {texts.length > 0 && (
                            <div className={styles.texts}>
                                <Dots
                                    players={players}
                                    playerIds={clear.flatMap(({ playerIds }) => playerIds)}
                                />
                                {others.map((found) => {
                                    const accepted = isRight(found);
                                    const { key, text, playerIds } = found;
                                    const content = (
                                        <>
                                            {text}
                                            <Dots players={players} playerIds={playerIds} />
                                        </>
                                    );
                                    return isClosed ? (
                                        <button
                                            key={key}
                                            type="button"
                                            className={styles.text}
                                            aria-label={t('field.accept', { number: index + 1, text })}
                                            aria-pressed={accepted}
                                            onClick={() =>
                                                act({ type: 'judgeText', key, verdict: !accepted })
                                            }
                                        >
                                            {content}
                                        </button>
                                    ) : (
                                        <span key={key} className={styles.text}>
                                            {content}
                                        </span>
                                    );
                                })}
                            </div>
                        )}
                    </>
                );
            }}
        </FieldGrid>
    );
}

function Dots({ players, playerIds }: { players: readonly PlayerInfo[]; playerIds: readonly string[] }) {
    return players.map(
        ({ id, name }, index) =>
            playerIds.includes(id) && (
                <span
                    key={id}
                    className={styles.dot}
                    title={name}
                    style={{ '--player-color': avatarColor(index) } as CSSProperties}
                />
            ),
    );
}

/** Opens one cell after another, with the answers first and then the solution. Gives the points at the end. */
export function FieldControls({
    answerType,
    state,
    act,
}: Pick<HostFieldProps, 'answerType' | 'state' | 'act'>) {
    const t = useGameTexts();
    const { revealed, opened, shownCells } = state;
    const isOpen = opened !== null && !revealed.includes(opened);
    const hasAnswers = opened !== null && shownCells.includes(opened);
    const total = answerType.cells.length;
    // After the one that is open, so that the host can also start in the middle.
    const hidden = answerType.cells.map((_, index) => index).filter((index) => !revealed.includes(index));
    const next = hidden.find((index) => index > (opened ?? -1)) ?? hidden[0];
    return (
        <>
            <p className={roundStyles.hint}>{t('field.revealed', { count: revealed.length, total })}</p>
            <p className={roundStyles.hint}>
                {t(
                    next === undefined
                        ? 'field.finishHint'
                        : !isOpen
                          ? 'field.openHint'
                          : hasAnswers
                            ? 'field.solutionHint'
                            : 'field.answersHint',
                )}
            </p>
            {opened !== null && <Button onClick={() => act({ type: 'closeCell' })}>{t('field.back')}</Button>}
            {next === undefined ? (
                <Button look="primary" size="large" onClick={() => act({ type: 'showSolution' })}>
                    {t('field.finish')}
                </Button>
            ) : (
                <>
                    <Button onClick={() => act({ type: 'revealAll' })}>{t('field.revealAll')}</Button>
                    {!isOpen ? (
                        <Button
                            look="primary"
                            size="large"
                            onClick={() => act({ type: 'openCell', index: next })}
                        >
                            {t('field.nextReveal')}
                        </Button>
                    ) : hasAnswers ? (
                        <Button
                            look="primary"
                            size="large"
                            onClick={() => act({ type: 'reveal', index: opened })}
                        >
                            {t('field.showSolution')}
                        </Button>
                    ) : (
                        <Button look="primary" size="large" onClick={() => act({ type: 'showCell' })}>
                            {t('field.showAnswers')}
                        </Button>
                    )}
                </>
            )}
        </>
    );
}
