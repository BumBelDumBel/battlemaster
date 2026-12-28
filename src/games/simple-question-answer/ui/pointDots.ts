import type { Game } from '../logic/schema.ts';

const MAX_DOTS = 8;

/** Dots show how many rounds are still needed to win, which only makes sense for a small number. */
export function pointDots({ winCondition, negativePoints }: Game): number | null {
    if (negativePoints) return null;
    return winCondition.type === 'firstToReach' && winCondition.value <= MAX_DOTS ? winCondition.value : null;
}
