import type { BattleEditor } from '@/application/editing/BattleEditor.ts';
import { regularRoundCount } from '@/application/battle/loadBattle.ts';
import type { AppTexts } from '../../i18n/en.ts';
import type { Translate } from '../../i18n/texts.ts';
import type { MenuContent } from '../../widgets/ContextMenu.tsx';
import { roundTitle } from './GamePages.tsx';
import type { SelectedGame, Selection } from './selection.ts';

/** What can be done with games and rounds, with the buttons of their pages as well as with a right click. */

export interface Deletion {
    of: 'game' | 'round';
    title: string;
    text: string;
    run(): void;
}

interface ActionOptions {
    t: Translate<AppTexts>;
    editor: BattleEditor;
    selected: SelectedGame;
    onSelect(selection: Selection): void;
    /** Asks before running it. */
    onDelete(deletion: Deletion): void;
}

export function gameActions({
    t,
    editor,
    selected,
    onSelect,
    onDelete,
    title,
}: ActionOptions & { title: string }) {
    const { key: gameKey } = selected.entry;
    const { isTiebreaker } = selected;
    const duplicate = () => onSelect({ page: 'settings', gameKey: editor.duplicateGame(gameKey) });
    const remove = () =>
        onDelete({
            of: 'game',
            title: t('creator.deleteGameQuestion'),
            text: t('creator.deleteGameText', { name: title }),
            run: () => {
                editor.deleteGame(gameKey);
                onSelect({ page: 'general' });
            },
        });
    const menu: MenuContent = {
        title,
        entries: [
            { icon: 'duplicate', label: t('creator.duplicateGame'), onSelect: duplicate },
            {
                icon: 'trophy',
                label: isTiebreaker ? t('creator.makeRegularGame') : t('creator.makeTiebreakerGame'),
                onSelect: () => editor.moveGame(gameKey, !isTiebreaker),
            },
            { icon: 'delete', label: t('creator.deleteGame'), onSelect: remove },
        ],
    };
    return { duplicate, remove, menu };
}

export function roundActions({
    t,
    editor,
    selected,
    roundKeys,
    onSelect,
    onDelete,
}: ActionOptions & { roundKeys: readonly string[] }) {
    const { key: gameKey, roundKeys: allKeys, logic, game } = selected.entry;
    const count = roundKeys.length;
    const index = allKeys.indexOf(roundKeys[0] ?? '');
    const number = roundTitle(t, selected.entry, index);
    const regular = allKeys
        .slice(0, regularRoundCount(selected.entry))
        .filter((key) => roundKeys.includes(key));

    const duplicate = () =>
        onSelect({ page: 'round', gameKey, roundKeys: editor.duplicateRounds(gameKey, roundKeys) });
    const run = () => {
        const last = allKeys.findLastIndex((key) => roundKeys.includes(key));
        const neighbor = allKeys[last + 1] ?? allKeys.findLast((key) => !roundKeys.includes(key)) ?? null;
        onSelect(
            neighbor === null
                ? { page: 'settings', gameKey }
                : { page: 'round', gameKey, roundKeys: [neighbor] },
        );
        editor.deleteRounds(gameKey, roundKeys);
    };
    const remove = () => {
        const question =
            count === 1
                ? {
                      title: t('creator.deleteRoundQuestion'),
                      text: t('creator.deleteRoundText', {
                          name: logic.roundLabel(logic.getRounds(game)[index]) || number,
                      }),
                  }
                : {
                      title: t('creator.deleteRoundsQuestion', { count }),
                      text: t('creator.deleteRoundsText', { count }),
                  };
        onDelete({ of: 'round', ...question, run });
    };
    const menu: MenuContent = {
        title: count === 1 ? number : t('creator.selectedRounds', { count }),
        entries: [
            { icon: 'duplicate', label: t('creator.duplicateRound', { count }), onSelect: duplicate },
            regular.length > 0
                ? {
                      icon: 'trophy',
                      label: t('creator.makeTiebreaker', { count }),
                      // The others already are, and keep their place.
                      onSelect: () => editor.moveRounds(gameKey, regular, true),
                  }
                : {
                      icon: 'trophy',
                      label: t('creator.makeRegularRound', { count }),
                      onSelect: () => editor.moveRounds(gameKey, roundKeys, false),
                  },
            { icon: 'delete', label: t('creator.deleteRound', { count }), onSelect: remove },
        ],
    };
    return { duplicate, remove, menu };
}
