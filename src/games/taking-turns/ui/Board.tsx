import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import type { Move } from '../logic/board.ts';
import type { PlayerView } from '../logic/round.ts';
import type { Round } from '../logic/schema.ts';
import { ListBoard } from './ListBoard.tsx';
import { MatchBoard } from './MatchBoard.tsx';
import { SortBoard } from './SortBoard.tsx';

/** What everyone can see. The host and the players get the same. */
export type Shown = Pick<PlayerView, 'step' | 'solved' | 'revealed' | 'placed' | 'values' | 'hasTiebreaker'>;

/** Values and details stay hidden until the round is decided. */
export const isDecided = ({ step }: Pick<Shown, 'step'>) => step === 'decided' || step === 'finished';

/** What only the host can do. Undefined while it is not possible. */
export interface BoardControls {
    onPlace?: ((move: Move) => void) | undefined;
    /** Adds something that nobody has found. */
    onShow?: ((item: number) => void) | undefined;
    onShowValue?: ((item: number) => void) | undefined;
}

interface BoardProps {
    round: Round;
    shown: Shown;
    assets: AssetSource;
    controls?: BoardControls;
}

export function Board({ round, shown, assets, controls = {} }: BoardProps) {
    switch (round.kind) {
        case 'sort':
            return <SortBoard round={round} shown={shown} assets={assets} controls={controls} />;
        case 'list':
            return <ListBoard round={round} shown={shown} />;
        case 'match':
            return <MatchBoard round={round} shown={shown} assets={assets} controls={controls} />;
    }
}
