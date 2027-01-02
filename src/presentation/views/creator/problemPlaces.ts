import { assetField, type Problem } from '@/application/battle/findProblems.ts';
import type { Draft } from '@/application/editing/draft.ts';
import type { Selection } from './selection.ts';

/** These concern a game, but are fixed in the general settings. */
const GENERAL_FIELDS: readonly string[] = ['playersMin', 'playersMax'];

/** The page on which a problem can be fixed. */
export function placeOf({ gameIndex, roundIndex, field }: Problem, draft: Draft): Selection {
    if (field === 'games') return { page: 'overview' };
    const entry = gameIndex === null ? undefined : draft.games[gameIndex];
    if (!entry || GENERAL_FIELDS.includes(field)) return { page: 'general' };
    const roundKey = roundIndex === null ? undefined : entry.roundKeys[roundIndex];
    if (roundKey === undefined) {
        const background = entry.game.assets?.background;
        // Files of a game that are not its background belong to the content that its rounds share.
        const isFileOfPool =
            field.startsWith(assetField('')) &&
            (background === undefined || field !== assetField(background));
        return { page: field === 'pool' || isFileOfPool ? 'pool' : 'settings', gameKey: entry.key };
    }
    return { page: 'round', gameKey: entry.key, roundKeys: [roundKey] };
}

/** The same text for the same page. */
export function pageId(selection: Selection): string {
    if (selection.page === 'round') return `round:${selection.roundKeys.join()}`;
    return 'gameKey' in selection ? `${selection.page}:${selection.gameKey}` : selection.page;
}

/** Several rounds that are edited together are still remembered one by one. */
export function singlePageIds(selection: Selection): string[] {
    return selection.page === 'round'
        ? selection.roundKeys.map((roundKey) => pageId({ ...selection, roundKeys: [roundKey] }))
        : [pageId(selection)];
}

/** All pages that exist when a battle is opened. */
export function allPageIds(draft: Draft): string[] {
    return [
        'general',
        'overview',
        ...draft.games.flatMap(({ key, roundKeys }) => [
            pageId({ page: 'settings', gameKey: key }),
            pageId({ page: 'pool', gameKey: key }),
            ...roundKeys.map((roundKey) => pageId({ page: 'round', gameKey: key, roundKeys: [roundKey] })),
        ]),
    ];
}

/** Moves the focus to a field of the current page. */
export function focusField(page: HTMLElement, name: string): void {
    const field = [...page.querySelectorAll<HTMLElement>('[data-field]')].find(
        ({ dataset }) => dataset.field === name,
    );
    if (!field) return;
    const input = field.querySelector<HTMLElement>('input, textarea, select, button');
    (input ?? field).focus({ preventScroll: true });
    field.scrollIntoView({ block: 'center' });
}
