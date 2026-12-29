import type { TextKey } from '@/presentation/i18n/texts.ts';
import type { HostBubbleProps, PlayerMenuEntry } from '@/presentation/gameModules/gameUi.ts';
import type { HostAction, RoundState } from '../logic/round.ts';
import { hasBuzzer, type Game } from '../logic/schema.ts';
import type { en } from '../texts/en.ts';

type Props = Pick<
    HostBubbleProps<Game, RoundState, HostAction>,
    'game' | 'roundIndex' | 'state' | 'player' | 'act'
>;
type Entry = PlayerMenuEntry & { label: TextKey<typeof en> };

/** What the host can do with a player, depending on the answer type. */
export function playerMenu({ game, roundIndex, state, player: { id }, act }: Props): Entry[] {
    const round = game.rounds[roundIndex];
    if (!round) return [];
    const { step } = state;
    if (hasBuzzer(round.answerType)) {
        const isBanned = state.banned.includes(id);
        return [
            {
                icon: isBanned ? 'check' : 'banned',
                label: isBanned ? 'host.allowToBuzz' : 'host.banFromBuzzing',
                disabled: step !== 'answering' && step !== 'buzzed',
                onSelect: () => act({ type: 'setBanned', playerId: id, banned: !isBanned }),
            },
        ];
    }
    const hasAnswer = state.answers[id] !== undefined;
    const getsPoint = state.correct.includes(id);
    return [
        {
            icon: 'undo',
            label: 'host.free',
            disabled: step !== 'answering' || !hasAnswer,
            onSelect: () => act({ type: 'free', playerIds: [id] }),
        },
        {
            icon: 'question',
            label: 'host.revealAnswer',
            disabled: step !== 'closed' || !hasAnswer || state.shown.includes(id),
            onSelect: () => act({ type: 'showAnswer', playerId: id }),
        },
        {
            icon: getsPoint ? 'close' : 'check',
            label: getsPoint ? 'host.takePoint' : 'host.givePoint',
            disabled: step !== 'solution',
            onSelect: () => act({ type: 'mark', playerId: id, correct: !getsPoint }),
        },
    ];
}
