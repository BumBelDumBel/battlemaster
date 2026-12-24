import { useState, type ReactNode } from 'react';
import styles from './SortableList.module.css';

const STEPS: Record<string, number | undefined> = { ArrowUp: -1, ArrowDown: 1 };

interface SortableListProps<Item> {
    label: string;
    items: readonly Item[];
    keyOf(item: Item): string;
    selectedKey: string | null;
    hint: string;
    /** For screen readers, and as a tooltip. */
    nameOf(item: Item, index: number): string;
    children(item: Item, index: number): ReactNode;
    onSelect(key: string): void;
    onMove(from: number, to: number): void;
}

/** Items that can be selected and reordered, by dragging or by pressing Alt with an arrow key. */
export function SortableList<Item>({
    label,
    items,
    keyOf,
    selectedKey,
    hint,
    nameOf,
    children,
    onSelect,
    onMove,
}: SortableListProps<Item>) {
    const [dragged, setDragged] = useState<number | null>(null);
    const [target, setTarget] = useState<number | null>(null);

    const finish = () => {
        setDragged(null);
        setTarget(null);
    };

    return (
        <ol aria-label={label}>
            {items.map((item, index) => {
                const key = keyOf(item);
                const isTarget = dragged !== null && target === index && dragged !== index;
                return (
                    <li
                        key={key}
                        className={styles.item}
                        draggable
                        data-selected={key === selectedKey || undefined}
                        data-dragged={dragged === index || undefined}
                        data-target={isTarget ? (dragged > index ? 'before' : 'after') : undefined}
                        onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = 'move';
                            // Firefox does not start dragging without any data.
                            event.dataTransfer.setData('text/plain', nameOf(item, index));
                            setDragged(index);
                        }}
                        onDragOver={(event) => {
                            if (dragged === null) return;
                            event.preventDefault();
                            setTarget(index);
                        }}
                        onDrop={(event) => {
                            event.preventDefault();
                            if (dragged !== null) onMove(dragged, index);
                            finish();
                        }}
                        onDragEnd={finish}
                    >
                        <button
                            type="button"
                            className={styles.button}
                            aria-current={key === selectedKey || undefined}
                            aria-label={nameOf(item, index)}
                            title={`${nameOf(item, index)}\n${hint}`}
                            onClick={() => onSelect(key)}
                            onKeyDown={(event) => {
                                const change = STEPS[event.key];
                                if (!event.altKey || change === undefined) return;
                                event.preventDefault();
                                const to = index + change;
                                if (to >= 0 && to < items.length) onMove(index, to);
                            }}
                        >
                            {children(item, index)}
                        </button>
                    </li>
                );
            })}
        </ol>
    );
}
