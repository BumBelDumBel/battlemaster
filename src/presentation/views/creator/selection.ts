import type { Draft, DraftGame } from '@/application/editing/draft.ts';

export interface SelectedRounds {
    /** At least one, in the order of the list. */
    roundKeys: readonly string[];
    /** Where a range starts. The first selected round, if left out. */
    anchor?: string;
}

/** What is shown on the right side of the Creator. Games and rounds are identified by their keys. */
export type Selection =
    | { page: 'general' | 'overview' | 'errors' }
    | { page: 'settings' | 'defaults' | 'inheritance' | 'pool'; gameKey: string }
    | ({ page: 'round'; gameKey: string } & SelectedRounds);

export interface SelectedGame {
    entry: DraftGame;
    index: number;
    isTiebreaker: boolean;
}

/** Null if the general settings are selected, or if the game does not exist anymore. */
export function findSelectedGame(draft: Draft, selection: Selection): SelectedGame | null {
    if (!('gameKey' in selection)) return null;
    const index = draft.games.findIndex(({ key }) => key === selection.gameKey);
    const entry = draft.games[index];
    if (!entry) return null;
    return { entry, index, isTiebreaker: index >= draft.games.length - draft.battle.tiebreakerCount };
}

/** Leaves out what does not exist anymore, e.g. after undoing that it was added. */
export function existingSelection(draft: Draft, selection: Selection): Selection {
    if (!('gameKey' in selection)) return selection;
    const selected = findSelectedGame(draft, selection);
    if (!selected) return { page: 'general' };
    if (selection.page !== 'round') return selection;
    const roundKeys = selected.entry.roundKeys.filter((key) => selection.roundKeys.includes(key));
    return roundKeys.length > 0
        ? { ...selection, roundKeys }
        : { page: 'settings', gameKey: selection.gameKey };
}

/** The keys that are held while clicking. */
export interface ClickModifiers {
    /** Ctrl, or Cmd on a Mac. */
    add: boolean;
    /** Shift. */
    range: boolean;
}

/**
 * Selects rounds like files in a file manager.
 *
 * @param order The keys of all rounds as they are listed.
 * @param current Null if no round is selected.
 */
export function selectRounds(
    order: readonly string[],
    current: SelectedRounds | null,
    clicked: string,
    { add, range }: ClickModifiers,
): SelectedRounds {
    if (!current || (!add && !range)) return { roundKeys: [clicked], anchor: clicked };

    const { roundKeys } = current;
    if (range) {
        const anchor = [current.anchor, roundKeys[0]].find((key) => key && order.includes(key)) ?? clicked;
        const [from = 0, to = 0] = [order.indexOf(anchor), order.indexOf(clicked)].sort((a, b) => a - b);
        const inRange = order.slice(from, to + 1);
        return {
            roundKeys: order.filter((key) => inRange.includes(key) || (add && roundKeys.includes(key))),
            anchor,
        };
    }
    const isLast = roundKeys.length === 1 && roundKeys[0] === clicked;
    if (isLast) return current;
    return {
        roundKeys: order.filter((key) => roundKeys.includes(key) !== (key === clicked)),
        anchor: clicked,
    };
}

/**
 * Selects all regular rounds, or also the tiebreaker rounds if the regular ones are already selected.
 *
 * @param current The selected rounds. Empty if none is selected.
 */
export function selectAllRounds(
    order: readonly string[],
    regularCount: number,
    current: readonly string[],
): string[] {
    const regular = order.slice(0, regularCount);
    return regular.every((key) => current.includes(key)) ? [...order] : regular;
}
