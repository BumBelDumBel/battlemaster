import { useMemo, type RefObject } from 'react';
import type { FreeSpace } from '@/presentation/widgets/freeSpace.ts';

/** The space between the players on the left and those on the right, which reaches further down. */
function findMiddle(playable: HTMLElement | null): DOMRect | null {
    const panel = document.querySelector('.bm-center form, .bm-center .bm-own-answer');
    if (!playable || !panel) return null;
    const [main, below] = [playable.getBoundingClientRect(), panel.getBoundingClientRect()];
    const space = 16;
    let { left, right } = main;
    for (const tile of document.querySelectorAll('.bm-player-tile')) {
        const { left: from, right: to, top, bottom } = tile.getBoundingClientRect();
        if (bottom <= main.bottom) continue;
        // In portrait format, the players are not next to the panel.
        if (top >= below.bottom || bottom <= below.top) return null;
        if (to <= below.left) left = Math.max(left, to + space);
        else right = Math.min(right, from - space);
    }
    return new DOMRect(left, main.top, right - left, below.top - space - main.top);
}

/** Where a map or picture behind everything else is not covered. The larger part is used. */
export function useSceneSpace(playable: RefObject<HTMLElement | null>): FreeSpace {
    return useMemo(
        () => ({ main: playable, findOther: () => findMiddle(playable.current), around: '.bm-center > *' }),
        [playable],
    );
}
