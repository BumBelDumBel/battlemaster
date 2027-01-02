import { useMemo, useState, type ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { MapView } from '@/presentation/widgets/WorldMap/MapView.ts';
import type { RoundState } from '../logic/round.ts';
import { targetOf, type MapType, type Round } from '../logic/schema.ts';
import { MapScene, pinsOf, ResetView } from './MapScene.tsx';

interface HostMapProps {
    round: Round;
    answerType: MapType;
    state: RoundState;
    players: readonly PlayerInfo[];
    isSolved: boolean;
    children: ReactNode;
}

/** The host sees the solution and all pins from the beginning, and can always move the map. */
export function HostMap({ round, answerType, state, players, isSolved, children }: HostMapProps) {
    const [view, setView] = useState<MapView | null>(null);
    const { answers, drafts, shown } = state;
    const pins = useMemo(
        () => [
            ...pinsOf(players, answers, { hasNames: true, isDraft: false }),
            ...pinsOf(players, drafts, { hasNames: true, isDraft: true }),
        ],
        [players, answers, drafts],
    );
    const type = useMemo(() => ({ ...answerType, canMove: true }), [answerType]);
    return (
        <MapScene
            answerType={type}
            pins={pins}
            shown={shown}
            target={targetOf(round.answer)}
            isSolved={isSolved}
            view={view}
            onReady={setView}
            controls={<ResetView answerType={type} isSolved={isSolved} view={view} />}
        >
            {children}
        </MapScene>
    );
}
