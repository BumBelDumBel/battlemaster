import { useEffect, useRef } from 'react';
import boardStyles from '@/presentation/widgets/Board.module.css';
import { Icon, type IconName } from '@/presentation/widgets/Icon.tsx';
import styles from './HostList.module.css';

export interface HostListRow {
    key: number;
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
    rows: readonly HostListRow[];
    /** The key of what is shown right now, or what comes next. It always stays visible. */
    current: number | null;
}

/** Everything that is played in the round with what is right, only for the host. */
export function HostList({ label, head, rows, current }: HostListProps) {
    const list = useRef<HTMLOListElement>(null);
    useEffect(() => {
        const box = list.current;
        const row = box?.querySelector<HTMLElement>('[data-current]');
        if (!box || !row) return;
        // The next ones are more important than those before.
        box.scrollTop = row.offsetTop - box.offsetTop - row.offsetHeight;
    }, [current]);
    return (
        <section className={`${styles.box} bm-host-solution`} aria-label={label}>
            <p className={styles.head}>{head}</p>
            <ol ref={list} className={`${styles.list} ${boardStyles.scroller}`}>
                {rows.map(({ key, name, detail, mark, isDone }) => (
                    <li
                        key={key}
                        className={styles.row}
                        data-current={key === current || undefined}
                        data-done={isDone || undefined}
                    >
                        <span className={styles.number}>{key + 1}</span>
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
