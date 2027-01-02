import type { RoundLook } from '@/presentation/gameModules/gameUi.ts';
import type { Kind } from '../logic/schema.ts';

/** Helps to recognize the kind of a round in the Creator. */
export const KIND_LOOK: Record<Kind, RoundLook> = {
    sort: { icon: 'order', color: 'var(--bm-color-avatar-2)' },
    match: { icon: 'match', color: 'var(--bm-color-avatar-5)' },
    list: { icon: 'list', color: 'var(--bm-color-avatar-3)' },
};
