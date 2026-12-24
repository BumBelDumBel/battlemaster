import type { Round } from '../logic/schema.ts';
import { formatSolution } from './formatAnswer.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';

/** Shows the solution to everyone at the end of a round. */
export function SolutionBanner(round: Pick<Round, 'answer' | 'answerType'>) {
    const t = useGameTexts();
    return (
        <div className={`${styles.banner} bm-solution`}>
            <span className={styles.bannerLabel}>{t('play.solution')}</span>
            <span className={styles.bannerText}>{formatSolution(round)}</span>
        </div>
    );
}
