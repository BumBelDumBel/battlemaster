import { answerColor } from '@/presentation/widgets/answerColor.ts';
import type { Round } from '../logic/schema.ts';
import { colorOf, useAnswerFormat } from './formatAnswer.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';

const LONG_TEXT = 80;

/** Shows the solution to everyone at the end of a round. Lists of answers are shown by `AnswerBoard`. */
export function SolutionBanner({ answer, answerType }: Pick<Round, 'answer' | 'answerType'>) {
    const t = useGameTexts();
    const format = useAnswerFormat();
    if (answerType.type === 'multipleChoice' || answerType.type === 'multibuzzer') return null;
    const text = format.solution({ answer, answerType });
    const color = colorOf(answer, answerType);
    return (
        <section
            className={`${styles.banner} bm-solution`}
            aria-label={t('play.solution')}
            {...answerColor(color)}
        >
            <p className={styles.bannerText} data-long={text.length > LONG_TEXT || undefined}>
                {text}
            </p>
        </section>
    );
}
