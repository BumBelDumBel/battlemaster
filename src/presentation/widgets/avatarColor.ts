const COLORS = 8;

/** @param who Position of the player, or "host". */
export function avatarColor(who: number | 'host'): string {
    return `var(--bm-color-avatar-${who === 'host' ? 'host' : (who % COLORS) + 1})`;
}
