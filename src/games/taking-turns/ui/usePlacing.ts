import { useState, type DragEvent, type KeyboardEvent } from 'react';
import type { Move } from '../logic/board.ts';

/**
 * Puts items somewhere on the board: by dragging, or by clicking on the item and then on the place. The latter also
 * works with the keyboard. Players get no function, and can only watch.
 */
export function usePlacing(onPlace: ((move: Move) => void) | undefined) {
    const [held, setHeld] = useState<number | null>(null);
    const [target, setTarget] = useState<number | null>(null);
    const release = () => {
        setHeld(null);
        setTarget(null);
    };
    const toggle = (item: number) => setHeld(held === item ? null : item);
    const placeAt = (place: number) => {
        if (held === null) return;
        onPlace?.({ item: held, place });
        release();
    };

    return {
        /** Whether something is waiting for a place. */
        isHolding: held !== null,
        /** Where the dragged item would be placed. */
        target,
        placeAt,
        itemProps: (item: number) =>
            onPlace && {
                // Firefox cannot drag real buttons.
                role: 'button',
                tabIndex: 0,
                draggable: true,
                'aria-pressed': held === item,
                onClick: () => toggle(item),
                onKeyDown: (event: KeyboardEvent) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    toggle(item);
                },
                onDragStart: ({ dataTransfer }: DragEvent) => {
                    dataTransfer.effectAllowed = 'move';
                    // Firefox does not start dragging without any data.
                    dataTransfer.setData('text/plain', String(item));
                    setHeld(item);
                },
                onDragEnd: release,
            },
        /** For an area in which an item can be dropped. It can contain several places. */
        dropProps: (placeOf: (event: DragEvent<HTMLElement>) => number) =>
            onPlace && {
                onDragOver: (event: DragEvent<HTMLElement>) => {
                    if (held === null) return;
                    event.preventDefault();
                    setTarget(placeOf(event));
                },
                onDragLeave: ({ currentTarget, relatedTarget }: DragEvent<HTMLElement>) => {
                    if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget))) {
                        setTarget(null);
                    }
                },
                onDrop: (event: DragEvent<HTMLElement>) => {
                    event.preventDefault();
                    placeAt(placeOf(event));
                },
            },
    };
}

export type Placing = ReturnType<typeof usePlacing>;
