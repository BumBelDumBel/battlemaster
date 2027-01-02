import { useEffect, useEffectEvent, useRef } from 'react';

const INTERVAL_MS = 200;

/**
 * Tells the host what is being typed, but not for every single key. As it compares with what the host
 * knows, messages that got lost are repeated, e.g. after the connection was interrupted.
 */
export function useDraft<Answer>(
    draft: Answer | null,
    known: Answer | null,
    onDraft: (draft: Answer | null) => void,
    isSame: (a: Answer | null, b: Answer | null) => boolean,
): void {
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isKnown = isSame(draft, known);
    const send = useEffectEvent(() => {
        timer.current = null;
        if (!isKnown) onDraft(draft);
    });

    useEffect(() => {
        if (timer.current === null && !isKnown) {
            timer.current = setTimeout(() => send(), INTERVAL_MS);
        }
        // Every change can need a new timer, even if the previous one was not known either.
    }, [draft, known, isKnown]);

    useEffect(
        () => () => {
            if (timer.current === null) return;
            clearTimeout(timer.current);
            // The host has closed answering while the player was still typing.
            send();
        },
        [],
    );
}
