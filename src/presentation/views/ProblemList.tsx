import type { Problem } from '@/application/battle/findProblems.ts';
import { useGameText, useTexts } from '../i18n/texts.ts';
import styles from './ProblemList.module.css';

export function useProblemText(): (problem: Problem) => string {
    const t = useTexts();
    const gameText = useGameText();
    return ({ message }) =>
        message.source === 'battle'
            ? t(`problems.${message.code}`, { detail: message.detail, count: message.count })
            : gameText(message.gameType, `problems.${message.code}`);
}

/** Null for the battle itself. */
export function useProblemPlace(): (problem: Problem) => string | null {
    const t = useTexts();
    return ({ gameIndex, roundIndex, tiebreakerIndex }) => {
        if (gameIndex === null) return null;
        if (tiebreakerIndex !== undefined) {
            return t('problems.inTiebreaker', { game: gameIndex + 1, round: tiebreakerIndex + 1 });
        }
        return roundIndex === null
            ? t('problems.inGame', { game: gameIndex + 1 })
            : t('problems.inRound', { game: gameIndex + 1, round: roundIndex + 1 });
    };
}

/** Names the problems of a battle together with the place where they are. */
export function ProblemList({ problems }: { problems: readonly Problem[] }) {
    const problemPlace = useProblemPlace();
    const problemText = useProblemText();
    return (
        <ul className={`${styles.list} bm-problems`}>
            {problems.map((problem, index) => {
                const place = problemPlace(problem);
                return (
                    <li key={index}>
                        {place !== null && <strong>{place}: </strong>}
                        {problemText(problem)}
                    </li>
                );
            })}
        </ul>
    );
}
