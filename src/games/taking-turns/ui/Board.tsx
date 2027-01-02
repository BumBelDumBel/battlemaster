import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import type { PlayerView } from '../logic/round.ts';
import type { Round } from '../logic/schema.ts';
import { ListBoard } from './ListBoard.tsx';

/** What everyone can see. The host and the players get the same. */
export type Shown = Pick<PlayerView, 'step' | 'solved' | 'revealed' | 'placed'>;

/** Values and details stay hidden until the round is decided. */
export const isDecided = ({ step }: Pick<Shown, 'step'>) => step === 'decided' || step === 'finished';

interface BoardProps {
    round: Round;
    shown: Shown;
    assets: AssetSource;
}

export const Board = ({ round, shown }: BoardProps) => <ListBoard round={round} shown={shown} />;
