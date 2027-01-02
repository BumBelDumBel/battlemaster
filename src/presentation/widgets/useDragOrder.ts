import { useLayoutEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';

const STEPS: Record<string, number | undefined> = {
    ArrowUp: -1,
    ArrowDown: 1,
    ArrowLeft: -1,
    ArrowRight: 1,
};

/** Reorders a list by dragging the handle of an item, or with the arrow keys while the handle is focused. */
export function useDragOrder(onMove: (from: number, to: number) => void, count: number) {
    const [dragged, setDragged] = useState<number | null>(null);
    const [target, setTarget] = useState<number | null>(null);

    // The focus stays on what was moved.
    const list = useRef<HTMLOListElement>(null);
    const handleToFocus = useRef<number | null>(null);
    useLayoutEffect(() => {
        if (handleToFocus.current === null) return;
        list.current?.querySelectorAll<HTMLElement>('[data-handle]')[handleToFocus.current]?.focus();
        handleToFocus.current = null;
    });

    const move = (from: number, to: number) => {
        if (from === to || to < 0 || to >= count) return;
        handleToFocus.current = to;
        onMove(from, to);
    };
    const finish = () => {
        setDragged(null);
        setTarget(null);
    };

    return {
        listProps: {
            ref: list,
            // Also between two items, where the last target still applies.
            onDragOver: (event: DragEvent) => {
                if (dragged !== null) event.preventDefault();
            },
            onDragLeave: ({ currentTarget, relatedTarget }: DragEvent) => {
                if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget)))
                    setTarget(null);
            },
            onDrop: (event: DragEvent) => {
                if (dragged === null) return;
                event.preventDefault();
                if (target !== null) move(dragged, target);
                finish();
            },
        },
        itemProps: (index: number) => ({
            'data-dragged': dragged === index || undefined,
            'data-target':
                dragged === null || target !== index || dragged === index
                    ? undefined
                    : dragged > index
                      ? 'before'
                      : 'after',
            onDragOver: () => {
                if (dragged !== null) setTarget(index);
            },
        }),
        handleProps: (index: number) => ({
            // Firefox cannot drag real buttons.
            role: 'button',
            tabIndex: 0,
            draggable: true,
            'data-handle': true,
            onDragStart: (event: DragEvent<HTMLElement>) => {
                const { dataTransfer, currentTarget } = event;
                dataTransfer.effectAllowed = 'move';
                // Firefox does not start dragging without any data.
                dataTransfer.setData('text/plain', currentTarget.textContent);
                const item = currentTarget.closest('li');
                if (item) dataTransfer.setDragImage(item, 16, 16);
                setDragged(index);
            },
            onDragEnd: finish,
            onKeyDown: (event: KeyboardEvent) => {
                const step = STEPS[event.key];
                if (step === undefined) return;
                event.preventDefault();
                move(index, index + step);
            },
        }),
    };
}
