import { useEffect, useEffectEvent } from 'react';

function isTyping(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && target.matches('input:not([type=range]), textarea, select');
}

/**
 * Lets players use keys during a round, no matter which element is focused. Neither while typing nor while a popup is
 * open. Holding a key only counts once, and the browser does not scroll or press the focused button because of it.
 */
export function useRoundKeys(keys: readonly string[], onPress: (key: string) => void): void {
    const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
        if (!keys.includes(event.key)) return;
        if (isTyping(event.target) || document.querySelector('dialog[open]')) return;
        event.preventDefault();
        if (!event.repeat) onPress(event.key);
    });
    useEffect(() => {
        const listener = (event: KeyboardEvent) => onKeyDown(event);
        window.addEventListener('keydown', listener);
        return () => window.removeEventListener('keydown', listener);
    }, []);
}
