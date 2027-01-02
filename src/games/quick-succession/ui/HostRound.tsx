import { higherLowerLogic } from '../logic/higherLower.ts';
import { liarLogic } from '../logic/liar.ts';
import { rapidLogic } from '../logic/rapid.ts';
import type { HostProps } from './Controls.tsx';
import { HigherLowerHost } from './HigherLowerHost.tsx';
import { LiarHost } from './LiarHost.tsx';
import { RapidHost } from './RapidHost.tsx';

export function HostRound(props: HostProps) {
    const { game, roundIndex, state } = props;
    const round = game.rounds[roundIndex];
    if (round?.kind === 'rapid' && state.kind === 'rapid') {
        return (
            <RapidHost {...props} round={round} state={state} view={rapidLogic.viewFor(state, round, '')} />
        );
    }
    if (round?.kind === 'liar' && state.kind === 'liar') {
        return <LiarHost {...props} round={round} state={state} view={liarLogic.viewFor(state, round, '')} />;
    }
    if (round?.kind === 'higherLower' && state.kind === 'higherLower') {
        return (
            <HigherLowerHost
                {...props}
                round={round}
                state={state}
                view={higherLowerLogic.viewFor(state, round, '')}
            />
        );
    }
    return null;
}
