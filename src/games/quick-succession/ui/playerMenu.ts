import type { HostBubbleProps, PlayerMenuEntry } from '@/presentation/gameModules/gameUi.ts';
import type { TextKey } from '@/presentation/i18n/texts.ts';
import type { HostAction } from '../logic/actions.ts';
import { strikeOptions, type RoundState } from '../logic/round.ts';
import type { Game } from '../logic/schema.ts';
import type { en } from '../texts/en.ts';

type Props = Pick<HostBubbleProps<Game, RoundState, HostAction>, 'state' | 'player' | 'act'>;
type Entry = PlayerMenuEntry & { label: TextKey<typeof en> };

/** Corrections of strikes. They are also in the edit menu. */
export function playerMenu({ state, player: { id }, act }: Props): Entry[] {
    if (state.kind === 'liar') return [];
    const { canGet, canLose } = strikeOptions(state, id);
    return [
        {
            icon: 'close',
            label: 'host.giveStrike',
            disabled: !canGet,
            onSelect: () => act({ type: 'strike', playerId: id }),
        },
        {
            icon: 'undo',
            label: 'host.takeStrikeOf',
            disabled: !canLose,
            onSelect: () => act({ type: 'takeStrike', playerId: id }),
        },
    ];
}
