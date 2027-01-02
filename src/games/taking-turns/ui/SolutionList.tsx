import type { ReactNode } from 'react';
import boardStyles from '@/presentation/widgets/Board.module.css';
import styles from './EntrySearch.module.css';
import { useGameTexts } from './texts.ts';

export interface SolutionRow {
    key: number;
    name: string;
    /** Shown before the name, e.g. a number or a value. */
    mark?: string;
    detail?: ReactNode;
    /** There is nothing left to do with it. */
    isDone: boolean;
    /** It is on the board, but not confirmed. */
    isPlaced: boolean;
    /** Only possible after the decision. */
    onShow?: (() => void) | undefined;
}

/** Everything that is right, only for the host. */
export function SolutionList({ rows }: { rows: readonly SolutionRow[] }) {
    const t = useGameTexts();
    return (
        <section className={`${styles.search} bm-host-solution`} aria-label={t('search.title')}>
            <ol className={`${styles.list} ${boardStyles.scroller}`}>
                {rows.map(({ key, name, mark, detail, isDone, isPlaced, onShow }) => (
                    <li key={key} className={styles.row}>
                        <button
                            type="button"
                            className={`${styles.entry} bm-solution-entry`}
                            disabled={!onShow}
                            data-done={isDone || undefined}
                            data-placed={isPlaced || undefined}
                            onClick={onShow}
                        >
                            {mark !== undefined && <span className={styles.number}>{mark}</span>}
                            <span className={styles.names}>{name}</span>
                            {detail !== undefined && <span className={styles.detail}>{detail}</span>}
                        </button>
                    </li>
                ))}
            </ol>
        </section>
    );
}
