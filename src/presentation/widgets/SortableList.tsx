import { Fragment, useLayoutEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import styles from './SortableList.module.css';

const STEPS: Record<string, number | undefined> = { ArrowUp: -1, ArrowDown: 1 };

/** A position in one of the sections. */
export interface Position {
    section: number;
    index: number;
}

interface Section<Item> {
    label: string;
    items: readonly Item[];
    /** Shown above the items. */
    header?: ReactNode;
    /** Shown instead of the items if there are none. Items can also be dropped here. */
    emptyHint?: string | undefined;
    /** Shown below the items. */
    footer?: ReactNode;
}

interface SortableSectionsProps<Item> {
    sections: readonly Section<Item>[];
    keyOf(item: Item): string;
    selectedKey: string | null;
    hint: string;
    /** For screen readers, and as a tooltip. */
    nameOf(item: Item, position: Position): string;
    children(item: Item, position: Position): ReactNode;
    onSelect(key: string): void;
    /** @param to Where the item is afterwards. */
    onMove(from: Position, to: Position): void;
}

interface Target extends Position {
    side: 'before' | 'after';
}

/**
 * Items that can be selected and reordered, also from one section into another, by dragging or by pressing
 * Alt with an arrow key.
 */
export function SortableSections<Item>({
    sections,
    keyOf,
    selectedKey,
    hint,
    nameOf,
    children,
    onSelect,
    onMove,
}: SortableSectionsProps<Item>) {
    const [dragged, setDragged] = useState<Position | null>(null);
    const [target, setTarget] = useState<Target | null>(null);

    // An item gets a new element in another section, and would lose the focus.
    const root = useRef<HTMLDivElement>(null);
    const keyToFocus = useRef<string | null>(null);
    useLayoutEffect(() => {
        if (keyToFocus.current === null) return;
        const buttons = root.current?.querySelectorAll<HTMLElement>('[data-key]') ?? [];
        [...buttons].find(({ dataset }) => dataset.key === keyToFocus.current)?.focus();
        keyToFocus.current = null;
    });

    const finish = () => {
        setDragged(null);
        setTarget(null);
    };

    const targetAt = (event: DragEvent<HTMLElement>, position: Position): Target | null => {
        if (!dragged) return null;
        if (dragged.section === position.section) {
            return { ...position, side: dragged.index > position.index ? 'before' : 'after' };
        }
        const { top, height } = event.currentTarget.getBoundingClientRect();
        return { ...position, side: event.clientY < top + height / 2 ? 'before' : 'after' };
    };

    const drop = (event: DragEvent<HTMLElement>, position: Position) => {
        event.preventDefault();
        const place = targetAt(event, position);
        if (dragged && place) {
            const isOtherSection = dragged.section !== place.section;
            const index = place.index + (isOtherSection && place.side === 'after' ? 1 : 0);
            onMove(dragged, { section: place.section, index });
        }
        finish();
    };

    const dropProps = (position: Position) => ({
        onDragOver: (event: DragEvent<HTMLElement>) => {
            if (!dragged) return;
            event.preventDefault();
            setTarget(targetAt(event, position));
        },
        onDrop: (event: DragEvent<HTMLElement>) => drop(event, position),
    });

    const moveByKey = (key: string, from: Position, step: number) => {
        const index = from.index + step;
        const length = sections[from.section]?.items.length ?? 0;
        if (index >= 0 && index < length) {
            onMove(from, { section: from.section, index });
            return;
        }
        const other = sections[from.section + step];
        if (!other) return;
        keyToFocus.current = key;
        onMove(from, { section: from.section + step, index: step > 0 ? 0 : other.items.length });
    };

    const isAt = (place: Position | null, { section, index }: Position) =>
        place?.section === section && place.index === index;

    return (
        <div ref={root} className={styles.sections}>
            {sections.map(({ label, items, header, emptyHint, footer }, section) => (
                <Fragment key={label}>
                    {header}
                    {items.length === 0 && emptyHint !== undefined && (
                        <p
                            className={styles.empty}
                            data-target={isAt(target, { section, index: 0 }) || undefined}
                            {...dropProps({ section, index: 0 })}
                            // There is nothing to be dropped before or after.
                            onDrop={(event) => {
                                event.preventDefault();
                                if (dragged) onMove(dragged, { section, index: 0 });
                                finish();
                            }}
                        >
                            {emptyHint}
                        </p>
                    )}
                    <ol aria-label={label}>
                        {items.map((item, index) => {
                            const key = keyOf(item);
                            const position = { section, index };
                            const name = nameOf(item, position);
                            const isDragged = isAt(dragged, position);
                            const isTarget = dragged !== null && !isDragged && isAt(target, position);
                            return (
                                <li
                                    key={key}
                                    className={styles.item}
                                    draggable
                                    data-selected={key === selectedKey || undefined}
                                    data-dragged={isDragged || undefined}
                                    data-target={isTarget ? target?.side : undefined}
                                    onDragStart={(event) => {
                                        event.dataTransfer.effectAllowed = 'move';
                                        // Firefox does not start dragging without any data.
                                        event.dataTransfer.setData('text/plain', name);
                                        setDragged(position);
                                    }}
                                    {...dropProps(position)}
                                    onDragEnd={finish}
                                >
                                    <button
                                        type="button"
                                        className={styles.button}
                                        data-key={key}
                                        aria-current={key === selectedKey || undefined}
                                        aria-label={name}
                                        title={`${name}\n${hint}`}
                                        onClick={() => onSelect(key)}
                                        onKeyDown={(event) => {
                                            const step = STEPS[event.key];
                                            if (!event.altKey || step === undefined) return;
                                            event.preventDefault();
                                            moveByKey(key, position, step);
                                        }}
                                    >
                                        {children(item, position)}
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                    {footer}
                </Fragment>
            ))}
        </div>
    );
}

interface SortableListProps<Item> extends Omit<
    SortableSectionsProps<Item>,
    'sections' | 'nameOf' | 'children' | 'onMove'
> {
    label: string;
    items: readonly Item[];
    nameOf(item: Item, index: number): string;
    children(item: Item, index: number): ReactNode;
    onMove(from: number, to: number): void;
}

/** The same with only one section. */
export function SortableList<Item>({
    label,
    items,
    nameOf,
    children,
    onMove,
    ...rest
}: SortableListProps<Item>) {
    return (
        <SortableSections
            {...rest}
            sections={[{ label, items }]}
            nameOf={(item, { index }) => nameOf(item, index)}
            onMove={(from, to) => onMove(from.index, to.index)}
        >
            {(item, { index }) => children(item, index)}
        </SortableSections>
    );
}
