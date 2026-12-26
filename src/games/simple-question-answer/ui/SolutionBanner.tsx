import type { Round } from '../logic/schema.ts';
import { formatSolution } from './formatAnswer.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';

const LONG_TEXT = 80;

/** Shows the solution to everyone at the end of a round. */
export function SolutionBanner(round: Pick<Round, 'answer' | 'answerType'>) {
    const t = useGameTexts();
    const text = formatSolution(round);
    return (
        <section className={`${styles.banner} bm-solution`} aria-label={t('play.solution')}>
            <p className={styles.bannerText} data-long={text.length > LONG_TEXT || undefined}>
                {text}
            </p>
        </section>
    );
}
