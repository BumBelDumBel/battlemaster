import type { HostBubbleProps, PlayerMenuEntry } from '@/presentation/gameModules/gameUi.ts';
import type { TextKey } from '@/presentation/i18n/texts.ts';
import { strikeOptions, type HostAction, type RoundState } from '../logic/round.ts';
import type { Game } from '../logic/schema.ts';
import type { en } from '../texts/en.ts';

type Props = Pick<HostBubbleProps<Game, RoundState, HostAction>, 'state' | 'player' | 'act'>;
type Entry = PlayerMenuEntry & { label: TextKey<typeof en> };

/** The same for all kinds of rounds. */
export function playerMenu({ state, player: { id }, act }: Props): Entry[] {
    const { canGet, canLose, canHaveTurn } = strikeOptions(state, id);
    return [
        {
            icon: 'next',
            label: 'host.giveTurn',
            disabled: !canHaveTurn,
            onSelect: () => act({ type: 'setTurn', playerId: id }),
        },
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
