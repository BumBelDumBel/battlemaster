import type { RoundLook } from '@/presentation/gameModules/gameUi.ts';
import type { AnswerType } from '../logic/schema.ts';

/** Makes it easy to recognize the answer types in the Creator. */
export const ANSWER_TYPE_LOOK: Record<AnswerType['type'], RoundLook> = {
    buzzer: { icon: 'buzzer', color: 'var(--bm-color-avatar-1)' },
    multibuzzer: { icon: 'multibuzzer', color: 'var(--bm-color-avatar-8)' },
    input: { icon: 'keyboard', color: 'var(--bm-color-avatar-2)' },
    estimation: { icon: 'ruler', color: 'var(--bm-color-avatar-5)' },
    yesNo: { icon: 'yesNo', color: 'var(--bm-color-avatar-3)' },
    multipleChoice: { icon: 'list', color: 'var(--bm-color-avatar-7)' },
    map: { icon: 'map', color: 'var(--bm-color-avatar-6)' },
    imagePin: { icon: 'imagePin', color: 'var(--bm-color-avatar-8)' },
    field: { icon: 'field', color: 'var(--bm-color-avatar-2)' },
    nameMany: { icon: 'nameMany', color: 'var(--bm-color-avatar-4)' },
    color: { icon: 'color', color: 'var(--bm-color-avatar-4)' },
    tolerance: { icon: 'tolerance', color: 'var(--bm-color-own)' },
    order: { icon: 'order', color: 'var(--bm-color-avatar-2)' },
    hints: { icon: 'hints', color: 'var(--bm-color-avatar-5)' },
};
