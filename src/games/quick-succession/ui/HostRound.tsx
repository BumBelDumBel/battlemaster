import { liarLogic } from '../logic/liar.ts';
import type { HostProps } from './Controls.tsx';
import { LiarHost } from './LiarHost.tsx';

export function HostRound(props: HostProps) {
    const { game, roundIndex, state } = props;
    const round = game.rounds[roundIndex];
    if (!round) return null;
    return <LiarHost {...props} round={round} state={state} view={liarLogic.viewFor(state, round, '')} />;
}
