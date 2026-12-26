import { useEffect, useEffectEvent, useRef } from 'react';
import { isSameAnswer, type GivenAnswer } from '../logic/round.ts';

const INTERVAL_MS = 200;

/**
 * Tells the host what is being typed, but not for every single key. As it compares with what the host
 * knows, messages that got lost are repeated, e.g. after the connection was interrupted.
 */
export function useDraft(
    draft: GivenAnswer | null,
    known: GivenAnswer | null,
    onDraft: (draft: GivenAnswer | null) => void,
): void {
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const send = useEffectEvent(() => {
        timer.current = null;
        if (!isSameAnswer(draft, known)) onDraft(draft);
    });

    useEffect(() => {
        if (timer.current === null && !isSameAnswer(draft, known)) {
            timer.current = setTimeout(() => send(), INTERVAL_MS);
        }
    }, [draft, known]);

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
