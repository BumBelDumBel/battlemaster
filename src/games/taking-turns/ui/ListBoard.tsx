import type { CSSProperties } from 'react';
import { nameOfEntry } from '@/domain/texts/matching.ts';
import { movesOn } from '../logic/board.ts';
import type { ListRound } from '../logic/schema.ts';
import { isDecided, type Shown } from './Board.tsx';
import boardStyles from '@/presentation/widgets/Board.module.css';
import styles from './ListBoard.module.css';
import { useGameTexts } from './texts.ts';
import { latestMove, useLatest } from './useLatest.ts';

/** More columns make the entries narrower, and more rows make the board higher. */
const columnsFor = (count: number) => (count <= 8 ? 1 : count <= 20 ? 2 : count <= 30 ? 3 : 4);

/** The entries that were found. In a ranking, everyone also sees which places are still empty. */
export function ListBoard({ round, shown }: { round: ListRound; shown: Shown }) {
    const t = useGameTexts();
    const board = useLatest<HTMLOListElement>(shown);
    const { entries, numbered } = round;
    const latest = latestMove(shown);
    const found = movesOn(shown).map(({ item }) => item);
    // Without a ranking, the order is the one in which they were found.
    const places = numbered ? entries.map((_, index) => index) : found;
    const columns = columnsFor(entries.length);
    return (
        <div className={boardStyles.area} data-wide={columns > 3 || undefined}>
            {!numbered && (
                <p className={`${styles.count} bm-board-count`} role="status">
                    {t('board.found', { found: shown.solved.length, count: entries.length })}
                </p>
            )}
            <ol
                ref={board}
                data-dense={columns > 3 || undefined}
                className={`${styles.list} ${boardStyles.scroller} bm-board bm-list-board`}
                aria-label={t('board.list')}
                tabIndex={0}
                style={
                    { '--columns': columns, '--rows': Math.ceil(entries.length / columns) } as CSSProperties
                }
            >
                {places.map((index) => {
                    const entry = entries[index];
                    const isFound = found.includes(index);
                    const isRevealed = shown.revealed.some(({ item }) => item === index);
                    return (
                        <li
                            key={index}
                            className={`${styles.entry} bm-list-entry`}
                            data-found={isFound || undefined}
                            data-revealed={isRevealed || undefined}
                            data-latest={latest?.item === index || undefined}
                        >
                            {numbered && <span className={`${styles.number} bm-item-mark`}>{index + 1}</span>}
                            {entry && isFound ? (
                                <>
                                    <span className={styles.text}>{nameOfEntry(entry.text)}</span>
                                    {isDecided(shown) && entry.detail && (
                                        <span className={`${styles.detail} bm-list-detail`}>
                                            {entry.detail}
                                        </span>
                                    )}
                                </>
                            ) : (
                                <span className={styles.hidden}>{t('board.unknown')}</span>
                            )}
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}
