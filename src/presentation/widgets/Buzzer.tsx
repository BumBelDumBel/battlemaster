import { useEffect, useEffectEvent, useState } from 'react';
import styles from './Buzzer.module.css';

interface BuzzerProps {
    label: string;
    /** Changes every time the buzzers are opened. */
    opening: number;
    disabled: boolean;
    /** The host has confirmed that this player was the first. */
    isFirst: boolean;
    onBuzz(): void;
}

function isTyping(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && target.matches('input:not([type=range]), textarea, select');
}

/** Reacts to clicks and to the space bar, no matter which element is focused. */
export function Buzzer({ label, opening, disabled, isFirst, onBuzz }: BuzzerProps) {
    const [pressedOpening, setPressedOpening] = useState<number | null>(null);

    const press = () => {
        // Browsers report pointers on disabled buttons, too.
        if (disabled) return;
        setPressedOpening(opening);
        onBuzz();
    };

    const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
        if (event.key !== ' ' || isTyping(event.target) || document.querySelector('dialog[open]')) return;
        // Otherwise, the browser would scroll or press the focused button.
        event.preventDefault();
        if (!event.repeat) press();
    });

    useEffect(() => {
        const listener = (event: KeyboardEvent) => onKeyDown(event);
        window.addEventListener('keydown', listener);
        return () => window.removeEventListener('keydown', listener);
    }, []);

    return (
        <button
            type="button"
            className={`${styles.buzzer} bm-buzzer`}
            disabled={disabled}
            data-pressed={(!disabled && pressedOpening === opening) || undefined}
            data-buzzed={isFirst || undefined}
            // Reacts faster than a click, which only happens when the button is released.
            onPointerDown={(event) => {
                if (event.button === 0) press();
            }}
            // Only for keyboards and screen readers. A real click has been handled above.
            onClick={(event) => {
                if (event.detail === 0) press();
            }}
        >
            {label}
        </button>
    );
}
