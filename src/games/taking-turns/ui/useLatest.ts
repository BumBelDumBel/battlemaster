import { useEffect, useRef } from 'react';
import type { Move } from '../logic/board.ts';
import type { PlayerView } from '../logic/round.ts';

type Shown = Pick<PlayerView, 'solved' | 'revealed' | 'placed'>;

/** What has appeared on the board last. */
export const latestMove = ({ solved, revealed, placed }: Shown): Move | null =>
    placed ?? revealed.at(-1) ?? solved.at(-1) ?? null;

/**
 * Everyone scrolls on their own, but should see what the host has just placed. The element with `data-latest` moves
 * into view as soon as there is a new one.
 */
export function useLatest<T extends HTMLElement>(shown: Shown) {
    const board = useRef<T>(null);
    const latest = latestMove(shown);
    const key = latest && `${latest.item}-${latest.place}`;
    useEffect(() => {
        if (key === null) return;
        board.current
            ?.querySelector('[data-latest]')
            ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }, [key]);
    return board;
}
