import type { CSSProperties } from 'react';
import { readableOn } from '@/domain/numbers/colors.ts';

/** Shows an answer that is a color on this color. For elements whose styles support `data-color`. */
export function answerColor(color: string | undefined) {
    if (color === undefined) return {};
    const style = { '--answer-color': color, '--answer-text': readableOn(color) } as CSSProperties;
    return { 'data-color': true, style };
}
