import type { WinCondition } from '@/domain/battle/winCondition.ts';

const MAX_DOTS = 8;

interface PointsToWin {
    winCondition: WinCondition;
    negativePoints?: boolean | undefined;
}

/** Dots show how many rounds are still needed to win, which only makes sense for a small number. */
export function pointDots({ winCondition, negativePoints }: PointsToWin): number | null {
    if (negativePoints) return null;
    return winCondition.type === 'firstToReach' && winCondition.value <= MAX_DOTS ? winCondition.value : null;
}
