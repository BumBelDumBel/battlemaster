import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { isLastStep } from '@/domain/steps.ts';
import { Countdown } from '@/presentation/widgets/Countdown.tsx';
import type { PlayerView } from '../logic/round.ts';
import type { Solution, ToleranceType } from '../logic/schema.ts';
import { toleranceAt } from '../logic/stepRounds.ts';
import { useAnswerFormat } from './formatAnswer.ts';
import styles from './ToleranceBoard.module.css';
import { useGameTexts } from './texts.ts';

interface ToleranceBoardProps {
    answerType: ToleranceType;
    /** What the host and the players know about the round. */
    state: {
        step: PlayerView['step'];
        steps: PlayerView['steps'];
        guesses: readonly PlayerView['guesses'][number][];
        correct: readonly string[] | null;
    };
    players: readonly PlayerInfo[];
    /** Null until it is revealed. */
    solution: Solution | null;
    hostNow(): number;
}

/** How far a guess can be off, when this changes, and everything that was already guessed. */
export function ToleranceBoard({ answerType, state, players, solution, hostNow }: ToleranceBoardProps) {
    const t = useGameTexts();
    const format = useAnswerFormat();
    const { steps, guesses, correct } = state;
    if (!steps) return null;
    const { since, seconds } = steps;

    const status = () => {
        if (state.step === 'buzzed') return t('tolerance.paused');
        if (isLastStep(steps)) return t('tolerance.last');
        return steps.hasStarted ? t('tolerance.byHost') : t('tolerance.waiting');
    };

    return (
        <section className={`${styles.board} bm-tolerance`} aria-label={t('tolerance.title')}>
            <p className={`${styles.current} bm-tolerance-current`}>
                {format.tolerance(toleranceAt(answerType, steps), answerType)}
            </p>
            {solution === null && (
                <>
                    <ol className={`${styles.steps} bm-tolerance-steps`} aria-label={t('tolerance.steps')}>
                        {answerType.steps.map((tolerance, index) => (
                            <li
                                key={index}
                                className="bm-tolerance-step"
                                aria-current={index === steps.index ? 'step' : undefined}
                                data-current={index === steps.index || undefined}
                                data-past={index < steps.index || undefined}
                            >
                                {format.value(tolerance)}
                            </li>
                        ))}
                    </ol>
                    <div className={styles.time}>
                        {since === null ? (
                            <p className={styles.status}>{status()}</p>
                        ) : (
                            <Countdown timer={{ since, seconds }} hostNow={hostNow} />
                        )}
                    </div>
                </>
            )}
            {guesses.length > 0 && (
                <ul className={`${styles.guesses} bm-guesses`} aria-label={t('tolerance.guesses')}>
                    {guesses.map(({ playerId, value }, index) => {
                        // Only the last guess can be right, as it ends the round.
                        const isRight = index === guesses.length - 1 && correct?.includes(playerId) === true;
                        return (
                            <li key={index} className="bm-guess" data-correct={isRight || undefined}>
                                <span>{players.find(({ id }) => id === playerId)?.name}</span>
                                <strong>{format.given({ value, unit: answerType.unit }, answerType)}</strong>
                                {typeof solution === 'number' && (
                                    <span>{format.difference(value - solution, answerType)}</span>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
