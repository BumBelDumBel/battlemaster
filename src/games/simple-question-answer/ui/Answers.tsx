import type { ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { rankEstimations, type GivenAnswer } from '../logic/round.ts';
import type { Round } from '../logic/schema.ts';
import { formatConverted, formatGiven } from './formatAnswer.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';

interface AnswersProps {
    round: Round;
    players: readonly PlayerInfo[];
    answers: Readonly<Record<string, GivenAnswer>>;
    /** Null as long as nothing is decided. */
    correct: readonly string[] | null;
    /** Replaces the text that says whether an answer is correct. */
    verdict?: ((player: PlayerInfo, isCorrect: boolean) => ReactNode) | undefined;
}

/** The answers of all players. Estimations are sorted by distance as soon as they are judged. */
export function Answers({ round, players, answers, correct, verdict }: AnswersProps) {
    const t = useGameTexts();
    const { answerType } = round;
    const isEstimation = answerType.type === 'estimation';
    const ranking = isEstimation && correct ? rankEstimations(round, answers) : [];
    const rankOf = ({ id }: PlayerInfo) => {
        const rank = ranking.findIndex(({ playerId }) => playerId === id);
        return rank === -1 ? ranking.length : rank;
    };
    const sorted = [...players].sort((a, b) => rankOf(a) - rankOf(b));

    return (
        <ul className={`${styles.answers} bm-answers`}>
            {sorted.map((player) => {
                const answer = answers[player.id];
                const converted = ranking.find(({ playerId }) => playerId === player.id)?.converted ?? null;
                const isCorrect = correct?.includes(player.id) ?? false;
                const isJudged = answer !== undefined && correct !== null;
                return (
                    <li
                        key={player.id}
                        className={`${styles.answer} bm-answer`}
                        data-correct={(isJudged && isCorrect) || undefined}
                        data-wrong={(isJudged && !isCorrect && !isEstimation) || undefined}
                    >
                        <span className={styles.answerName}>{player.name}</span>
                        <span className={styles.answerText} data-missing={!answer || undefined}>
                            {answer ? formatGiven(answer, answerType) : t('play.nothing')}
                        </span>
                        {converted !== null && (
                            <span className={styles.converted}>
                                {t('play.converted', { value: formatConverted(converted, answerType) })}
                            </span>
                        )}
                        {isJudged && (
                            <span className={styles.verdict}>
                                {verdict?.(player, isCorrect) ??
                                    (isEstimation
                                        ? isCorrect && t('play.closest')
                                        : t(isCorrect ? 'play.correct' : 'play.wrong'))}
                            </span>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}
