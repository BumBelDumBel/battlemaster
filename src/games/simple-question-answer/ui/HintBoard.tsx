import { useEffect, useRef } from 'react';
import { isLastStep } from '@/domain/steps.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { Countdown } from '@/presentation/widgets/Countdown.tsx';
import { ItemCard } from '@/presentation/widgets/ItemCard.tsx';
import type { PlayerView } from '../logic/round.ts';
import type { HintsType } from '../logic/schema.ts';
import { pointsForHint } from '../logic/stepRounds.ts';
import styles from './HintBoard.module.css';
import { useGameTexts } from './texts.ts';

/** More of them only fit into two columns. */
const MANY_HINTS = 10;

interface HintBoardProps {
    answerType: HintsType;
    /** What the host and the players know about the round. */
    state: Pick<PlayerView, 'step' | 'steps'>;
    assets: AssetSource;
    isSolved: boolean;
    /** The host also sees what comes next. */
    isHost?: boolean;
}

/** All hints until now. */
export function HintBoard({ answerType, state, assets, isSolved, isHost = false }: HintBoardProps) {
    const t = useGameTexts();
    const { steps } = state;
    const index = steps?.index;
    const list = useRef<HTMLOListElement>(null);
    // There might be more than fit on the screen.
    useEffect(() => {
        if (index === undefined) return;
        list.current?.children[index]?.scrollIntoView({ block: 'nearest' });
    }, [index]);
    if (!steps) return null;
    const { hints } = answerType;
    const known = isSolved || isHost ? hints : hints.slice(0, steps.index + 1);
    const hasPictures = hints.some(({ image }) => image !== undefined);

    return (
        <section className={`${styles.board} bm-hints`} aria-label={t('hints.title')}>
            <ol
                ref={list}
                className={styles.list}
                data-pictures={hasPictures || undefined}
                data-many={hints.length > MANY_HINTS || undefined}
            >
                {known.map(({ text, image }, position) => {
                    const isHidden = position > steps.index;
                    return (
                        <li
                            key={position}
                            className={`${styles.hint} bm-hint`}
                            data-hidden={isHidden || undefined}
                            data-next={(!isSolved && position === steps.index + 1) || undefined}
                        >
                            <ItemCard
                                text={text}
                                image={image}
                                assets={assets}
                                mark={position + 1}
                                phase={isSolved ? 'solved' : 'open'}
                            />
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}

interface HintStatusProps {
    state: HintBoardProps['state'];
    hostNow(): number;
}

/** How many points are still possible, and when the next hint comes. Shown where everyone buzzes. */
export function HintStatus({ state, hostNow }: HintStatusProps) {
    const t = useGameTexts();
    const { step, steps } = state;
    if (!steps) return null;
    const { since, seconds, isAuto, hasStarted } = steps;
    const status = () => {
        if (step === 'buzzed') return t('hints.paused');
        if (isLastStep(steps)) return t('hints.last');
        return isAuto && !hasStarted ? t('hints.waiting') : t('hints.byHost');
    };
    return (
        <div className={`${styles.status} bm-hint-status`}>
            <p className={`${styles.points} bm-hint-points`}>
                {t('hints.possible', { count: pointsForHint(steps) })}
            </p>
            <div className={styles.time}>
                {since === null ? (
                    <p>{status()}</p>
                ) : (
                    <Countdown timer={{ since, seconds }} hostNow={hostNow} />
                )}
            </div>
        </div>
    );
}
