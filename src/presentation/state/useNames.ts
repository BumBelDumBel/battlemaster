import { useTranslation } from 'react-i18next';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';

/** Turns player ids into a list of names, e.g. "Alice, Bob and Carol". */
export function useNames(players: readonly PlayerInfo[]): (ids: readonly string[]) => string {
    const { i18n } = useTranslation();
    return (ids) =>
        new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
            ids.flatMap((id) => players.find((player) => player.id === id)?.name ?? []),
        );
}
