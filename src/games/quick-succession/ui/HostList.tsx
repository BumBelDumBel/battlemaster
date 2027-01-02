import { useEffect, useRef } from 'react';
import boardStyles from '@/presentation/widgets/Board.module.css';
import { Icon, type IconName } from '@/presentation/widgets/Icon.tsx';
import styles from './HostList.module.css';

export interface HostListRow {
    key: number;
    /** Null for something that does not count. The position in the list, if left out. */
    number?: number | null;
    name: string;
    /** E.g. who has buzzed. */
    detail?: string | undefined;
    mark: { icon: IconName; text: string; isWrong: boolean } | null;
    isDone: boolean;
}

interface HostListProps {
    label: string;
    /** Shown above the list. */
    head: string;
    /** Long names are cut off, as everyone can read the current one on the screen. */
    hasShortNames?: boolean;
    rows: readonly HostListRow[];
    /** The key of what is shown right now, or what comes next. It always stays visible. */
    current: number | null;
}

/** Everything that is played in the round with what is right, only for the host. */
export function HostList({ label, head, hasShortNames = false, rows, current }: HostListProps) {
    const list = useRef<HTMLOListElement>(null);
    useEffect(() => {
        const box = list.current;
        if (!box) return;
        const showCurrent = () => {
            const row = box.querySelector('[data-current]');
            if (!row) return;
            // The next ones are more important than those before.
            const { top, height } = row.getBoundingClientRect();
            box.scrollTop += top - box.getBoundingClientRect().top - height;
        };
        // Also calls it at the beginning.
        const observer = new ResizeObserver(showCurrent);
        observer.observe(box);
        return () => observer.disconnect();
    }, [current]);
    return (
        <section className={`${styles.box} bm-host-solution`} aria-label={label}>
            <p className={styles.head}>{head}</p>
            <ol
                ref={list}
                data-short={hasShortNames || undefined}
                className={`${styles.list} ${boardStyles.scroller}`}
            >
                {rows.map(({ key, number = key + 1, name, detail, mark, isDone }) => (
                    <li
                        key={key}
                        className={styles.row}
                        data-current={key === current || undefined}
                        data-done={isDone || undefined}
                    >
                        <span className={styles.number}>{number}</span>
                        <span className={styles.name}>{name}</span>
                        {detail !== undefined && <span className={styles.detail}>{detail}</span>}
                        {mark && (
                            <span className={styles.mark} data-wrong={mark.isWrong || undefined}>
                                <Icon name={mark.icon} />
                                {mark.text}
                            </span>
                        )}
                    </li>
                ))}
            </ol>
        </section>
    );
}
