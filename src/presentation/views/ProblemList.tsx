import type { Problem } from '@/application/battle/findProblems.ts';
import { useGameText, useTexts } from '../i18n/texts.ts';
import styles from './ProblemList.module.css';

export function useProblemText(): (problem: Problem) => string {
    const t = useTexts();
    const gameText = useGameText();
    return ({ message }) =>
        message.source === 'battle'
            ? t(`problems.${message.code}`, { detail: message.detail })
            : gameText(message.gameType, `problems.${message.code}`);
}

/** Names the problems of a battle together with the place where they are. */
export function ProblemList({ problems }: { problems: readonly Problem[] }) {
    const t = useTexts();
    const problemText = useProblemText();
    return (
        <ul className={`${styles.list} bm-problems`}>
            {problems.map((problem, index) => {
                const { gameIndex, roundIndex } = problem;
                return (
                    <li key={index}>
                        {gameIndex !== null && (
                            <strong>
                                {roundIndex === null
                                    ? t('problems.inGame', { game: gameIndex + 1 })
                                    : t('problems.inRound', { game: gameIndex + 1, round: roundIndex + 1 })}
                                {': '}
                            </strong>
                        )}
                        {problemText(problem)}
                    </li>
                );
            })}
        </ul>
    );
}
