import type { PlayerRoundProps } from '@/presentation/gameModules/gameUi.ts';
import type { PlayerAction } from '../logic/actions.ts';
import type { PlayerView } from '../logic/round.ts';
import type { Game } from '../logic/schema.ts';
import { LiarPlayer } from './LiarPlayer.tsx';

export type PlayerProps<View extends PlayerView = PlayerView> = PlayerRoundProps<Game, View, PlayerAction>;

export function PlayerRound(props: PlayerProps) {
    const round = props.game.rounds[props.roundIndex];
    if (!round) return null;
    return <LiarPlayer {...props} round={round} />;
}
