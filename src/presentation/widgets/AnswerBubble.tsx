import type { ReactNode } from 'react';
import styles from './AnswerBubble.module.css';
import { answerColor } from './answerColor.ts';

interface AnswerBubbleProps {
    /**
     * `draft` and `hidden` are answers that only the host can read, `blank` is one that is hidden from
     * whoever sees it. `count` is a number that grows.
     */
    state: 'empty' | 'draft' | 'hidden' | 'blank' | 'count' | 'shown';
    isCorrect?: boolean;
    /** Only if nobody can think that an unmarked answer is right. */
    isWrong?: boolean;
    text?: string;
    /** Shows this color behind the text. */
    color?: string | undefined;
    /** Additional information, e.g. how far an estimation is off. */
    details?: ReactNode;
    /** Buttons of the host. */
    controls?: ReactNode;
}

const LONG_TEXT = 28;

/** What a player has answered, above their avatar. Takes the same space if there is nothing to show. */
export function AnswerBubble({
    state,
    isCorrect = false,
    isWrong = false,
    text,
    color,
    details,
    controls,
}: AnswerBubbleProps) {
    return (
        <div className={styles.space} data-controls={controls !== undefined || undefined}>
            {(state !== 'empty' || text !== undefined) && (
                <div
                    // Makes a revealed answer and every new number pop up.
                    key={state === 'shown' ? 'shown' : state === 'count' ? `count ${text}` : 'other'}
                    className={`${styles.bubble} bm-answer`}
                    data-state={state}
                    data-correct={isCorrect || undefined}
                    data-wrong={isWrong || undefined}
                    {...answerColor(color)}
                >
                    <span className={styles.text} data-long={(text?.length ?? 0) > LONG_TEXT || undefined}>
                        {text}
                    </span>
                    {details && <span className={`${styles.details} bm-answer-details`}>{details}</span>}
                </div>
            )}
            {controls}
        </div>
    );
}
