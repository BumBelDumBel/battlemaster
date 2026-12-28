import { Icon } from '@/presentation/widgets/Icon.tsx';
import { filledAnswers } from '../logic/editing.ts';
import type { Round } from '../logic/schema.ts';
import { optionLetter } from './formatAnswer.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';

interface AnswerBoardProps {
    round: Round;
    isSolved: boolean;
    /** The positions of the answers in the list of a multibuzzer that have been found. */
    ticked: readonly number[];
    /** What the player has chosen. */
    choices?: readonly number[];
    /** Only for players, and as long as they can still choose. */
    onChoose?: ((index: number) => void) | undefined;
}

/** Answers that belong to the question: the options to choose from, or what has already been found. */
export function AnswerBoard({ round, isSolved, ticked, choices = [], onChoose }: AnswerBoardProps) {
    const { answer, answerType } = round;
    if (answerType.type === 'multipleChoice') {
        return (
            <Options options={answerType.options} isSolved={isSolved} choices={choices} onChoose={onChoose} />
        );
    }
    if (answerType.type === 'multibuzzer') {
        return <FoundAnswers answers={answer} isSolved={isSolved} ticked={ticked} />;
    }
    return null;
}

interface OptionsProps extends Pick<AnswerBoardProps, 'isSolved' | 'onChoose'> {
    options: readonly { text: string; correct: boolean }[];
    choices: readonly number[];
}

function Options({ options, isSolved, choices, onChoose }: OptionsProps) {
    const t = useGameTexts();
    return (
        <ul className={`${styles.options} bm-options`} aria-label={t('play.options')}>
            {options.map(({ text, correct }, index) => {
                const isChosen = choices.includes(index);
                return (
                    <li key={index}>
                        <button
                            type="button"
                            className={`${styles.option} bm-option`}
                            aria-pressed={isChosen}
                            disabled={!onChoose}
                            data-chosen={isChosen || undefined}
                            data-correct={(isSolved && correct) || undefined}
                            data-wrong={(isSolved && isChosen && !correct) || undefined}
                            onClick={() => onChoose?.(index)}
                        >
                            <span className={styles.letter}>{optionLetter(index)}</span>
                            <span className={styles.optionText}>{text}</span>
                            {isSolved && correct && <Icon name="check" />}
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}

interface FoundAnswersProps extends Pick<AnswerBoardProps, 'isSolved' | 'ticked'> {
    answers: Round['answer'];
}

/** In the order they were found. At the end, the others follow. */
function FoundAnswers({ answers, isSolved, ticked }: FoundAnswersProps) {
    const t = useGameTexts();
    if (!Array.isArray(answers) || filledAnswers(answers).length === 0) return null;
    const missed = answers
        .map((_, index) => index)
        .filter((index) => !ticked.includes(index) && answers[index]?.trim());
    const shown = isSolved ? [...ticked, ...missed] : ticked;
    if (shown.length === 0) return null;
    return (
        <ul
            className={`${styles.found} bm-found-answers`}
            aria-label={t(isSolved ? 'play.solution' : 'play.found')}
        >
            {shown.map((index) => (
                <li key={index} className="bm-found-answer" data-found={ticked.includes(index) || undefined}>
                    {ticked.includes(index) && <Icon name="check" />}
                    {answers[index]}
                </li>
            ))}
        </ul>
    );
}
