import { Fragment, useLayoutEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import styles from './SortableList.module.css';

const STEPS: Record<string, number | undefined> = { ArrowUp: -1, ArrowDown: 1 };

/** A position in one of the sections. */
export interface Position {
    section: number;
    index: number;
}

/** The keys that are held while clicking. */
interface ClickModifiers {
    /** Ctrl, or Cmd on a Mac. */
    add: boolean;
    /** Shift. */
    range: boolean;
}

/** Where items are inserted. */
export interface Destination {
    section: number;
    /** Null for the end of the section. */
    before: string | null;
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
    selectedKeys: readonly string[];
    hint: string;
    /** For screen readers, and as a tooltip. */
    nameOf(item: Item, position: Position): string;
    children(item: Item, position: Position): ReactNode;
    onSelect(key: string, modifiers: ClickModifiers): void;
    /** Several items are moved together if they are selected. They might also be from another section. */
    onMove(keys: string[], to: Destination): void;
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
    selectedKeys,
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

    const keysOf = (section: number) => sections[section]?.items.map(keyOf) ?? [];

    /** All selected items, if the given one is part of them. */
    const movedWith = (key: string): string[] => {
        if (!selectedKeys.includes(key)) return [key];
        return sections
            .flatMap((_, section) => keysOf(section))
            .filter((other) => selectedKeys.includes(other));
    };
    const draggedKey = dragged && keysOf(dragged.section)[dragged.index];
    const draggedKeys = draggedKey ? movedWith(draggedKey) : [];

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
        const keys = keysOf(position.section);
        // Dropping something on itself changes nothing.
        const isOnItself = draggedKeys.includes(keys[position.index] ?? '');
        if (dragged && place && !isOnItself) {
            const index = place.index + (place.side === 'after' ? 1 : 0);
            onMove(draggedKeys, { section: place.section, before: keys[index] ?? null });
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

    /** One place up or down, or into the next section. */
    const moveByKey = (key: string, section: number, step: number) => {
        const moved = movedWith(key);
        const keys = keysOf(section);
        const isMoved = (other: string) => moved.includes(other);
        const edge = step > 0 ? keys.findLastIndex(isMoved) : keys.findIndex(isMoved);
        keyToFocus.current = key;
        if (keys[edge + step] !== undefined) {
            onMove(moved, { section, before: keys[step > 0 ? edge + 2 : edge - 1] ?? null });
        } else if (sections[section + step]) {
            const before = step > 0 ? (keysOf(section + step)[0] ?? null) : null;
            onMove(moved, { section: section + step, before });
        }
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
                                if (dragged) onMove(draggedKeys, { section, before: null });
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
                            const isSelected = selectedKeys.includes(key);
                            const isDragged = draggedKeys.includes(key);
                            const isTarget = dragged !== null && !isDragged && isAt(target, position);
                            return (
                                <li
                                    key={key}
                                    className={styles.item}
                                    draggable
                                    data-selected={isSelected || undefined}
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
                                        aria-current={isSelected || undefined}
                                        aria-label={name}
                                        title={`${name}\n${hint}`}
                                        onClick={({ ctrlKey, metaKey, shiftKey }) =>
                                            onSelect(key, { add: ctrlKey || metaKey, range: shiftKey })
                                        }
                                        onKeyDown={(event) => {
                                            const step = STEPS[event.key];
                                            if (!event.altKey || step === undefined) return;
                                            event.preventDefault();
                                            moveByKey(key, section, step);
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
    /** @param to Where the item is afterwards. */
    onMove(from: number, to: number): void;
}

/** The same with only one section, and without moving several items together. */
export function SortableList<Item>({
    label,
    items,
    nameOf,
    children,
    onMove,
    ...rest
}: SortableListProps<Item>) {
    const move = ([key]: string[], { before }: Destination) => {
        const keys = items.map(rest.keyOf);
        const from = keys.findIndex((other) => other === key);
        const others = keys.filter((other) => other !== key);
        const next = keys.slice(before === null ? keys.length : keys.indexOf(before)).find((k) => k !== key);
        onMove(from, next === undefined ? others.length : others.indexOf(next));
    };
    return (
        <SortableSections
            {...rest}
            sections={[{ label, items }]}
            nameOf={(item, { index }) => nameOf(item, index)}
            onMove={move}
        >
            {(item, { index }) => children(item, index)}
        </SortableSections>
    );
}
