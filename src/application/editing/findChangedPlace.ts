import type { Draft, DraftGame } from './draft.ts';

/** Where something was changed. `games` and `rounds` stand for the lists themselves, e.g. their order. */
export type ChangedPlace =
    | { page: 'general' }
    | { page: 'games' }
    | { page: 'settings' | 'defaults' | 'inheritance' | 'pool' | 'rounds'; gameKey: string }
    | { page: 'round'; gameKey: string; roundKeys: string[] };

function findInGame(from: DraftGame, to: DraftGame): ChangedPlace {
    const gameKey = to.key;
    const oldRounds = from.logic.getRounds(from.game);
    const newRounds = to.logic.getRounds(to.game);
    const changed = to.roundKeys.filter(
        (key, index) => newRounds[index] !== oldRounds[from.roundKeys.indexOf(key)],
    );
    if (changed.length > 0) return { page: 'round', gameKey, roundKeys: changed };
    // The rounds themselves are the same, but some are gone or in another place.
    const isSameList =
        to.roundKeys.join() === from.roundKeys.join() &&
        to.game.tiebreakerCount === from.game.tiebreakerCount;
    if (!isSameList) return { page: 'rounds', gameKey };
    const hasSameSettings = (
        ['name', 'winCondition', 'rules', 'showRules', 'negativePoints', 'assets'] as const
    ).every((field) => from.game[field] === to.game[field]);
    if (!hasSameSettings) return { page: 'settings', gameKey };
    if (from.game.pool !== to.game.pool) return { page: 'pool', gameKey };
    return { page: from.game.inheritance === to.game.inheritance ? 'defaults' : 'inheritance', gameKey };
}

/** Finds the first difference (or all changed rounds of a game) that can be seen in the new draft. */
export function findChangedPlace(from: Draft, to: Draft): ChangedPlace {
    for (const game of to.games) {
        const old = from.games.find(({ key }) => key === game.key);
        if (!old) return { page: 'settings', gameKey: game.key };
        if (old.game !== game.game) return findInGame(old, game);
        if (old.skinCss !== game.skinCss) return { page: 'settings', gameKey: game.key };
    }
    if (from.battle.tiebreakerCount !== to.battle.tiebreakerCount) return { page: 'games' };
    if (from.battle !== to.battle || from.skinCss !== to.skinCss) return { page: 'general' };
    if (to.games.length !== from.games.length) return { page: 'games' };
    // Only files were added. They might also have been added without being used, so this is checked last.
    const withNewFiles = to.games.find(
        ({ key, assets }) => from.games.find((game) => game.key === key)?.assets !== assets,
    );
    if (withNewFiles) return { page: 'settings', gameKey: withNewFiles.key };
    return from.assets !== to.assets ? { page: 'general' } : { page: 'games' };
}
