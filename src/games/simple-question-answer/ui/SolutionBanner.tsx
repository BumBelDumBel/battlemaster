import { answerColor } from '@/presentation/widgets/answerColor.ts';
import { spotTargetOf, type Round } from '../logic/schema.ts';
import { colorOf, useAnswerFormat } from './formatAnswer.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';

const LONG_TEXT = 80;

/** Shows the solution to everyone at the end of a round. Lists and orders are shown by their own boards. */
export function SolutionBanner({ answer, answerType }: Pick<Round, 'answer' | 'answerType'>) {
    const t = useGameTexts();
    const format = useAnswerFormat();
    const { type } = answerType;
    if (['multipleChoice', 'multibuzzer', 'order', 'nameMany', 'field'].includes(type)) return null;
    // It is visible on the picture, so only a name adds something.
    if (type === 'imagePin' && !spotTargetOf(answer)?.name?.trim()) return null;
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
