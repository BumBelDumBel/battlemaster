import type { PlayerRoundProps } from '@/presentation/gameModules/gameUi.ts';
import type { PlayerAction } from '../logic/actions.ts';
import type { PlayerView } from '../logic/round.ts';
import type { Game } from '../logic/schema.ts';
import { HigherLowerPlayer } from './HigherLowerPlayer.tsx';
import { LiarPlayer } from './LiarPlayer.tsx';
import { RapidPlayer } from './RapidPlayer.tsx';

export type PlayerProps<View extends PlayerView = PlayerView> = PlayerRoundProps<Game, View, PlayerAction>;

export function PlayerRound(props: PlayerProps) {
    const { game, roundIndex, view } = props;
    const round = game.rounds[roundIndex];
    if (round?.kind === 'rapid' && view.kind === 'rapid') {
        return <RapidPlayer {...props} round={round} view={view} />;
    }
    if (round?.kind === 'liar' && view.kind === 'liar') {
        return <LiarPlayer {...props} round={round} view={view} />;
    }
    if (round?.kind === 'higherLower' && view.kind === 'higherLower') {
        return <HigherLowerPlayer {...props} round={round} view={view} />;
    }
    return null;
}
