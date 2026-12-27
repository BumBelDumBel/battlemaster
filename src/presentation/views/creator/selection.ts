import type { Draft, DraftGame } from '@/application/editing/draft.ts';

/** What is shown on the right side of the Creator. Games and rounds are identified by their keys. */
export type Selection =
    | { page: 'general' | 'overview' | 'errors' }
    | { page: 'settings' | 'defaults'; gameKey: string }
    | { page: 'round'; gameKey: string; roundKey: string };

export interface SelectedGame {
    entry: DraftGame;
    index: number;
}

/** Null if the general settings are selected, or if the game does not exist anymore. */
export function findSelectedGame(draft: Draft, selection: Selection): SelectedGame | null {
    if (!('gameKey' in selection)) return null;
    const index = draft.games.findIndex(({ key }) => key === selection.gameKey);
    const entry = draft.games[index];
    return entry ? { entry, index } : null;
}
