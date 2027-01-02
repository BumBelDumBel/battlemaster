import { isOut } from '@/domain/strikes.ts';
import type { PlayerMark, PlayerMarks, PlayerStrikes } from '@/presentation/gameModules/gameUi.ts';
import { isOpen, totalPoints, viewFor, type PlayerView, type RoundState } from '../logic/round.ts';

export function marksForPlayer(view: PlayerView): PlayerMarks {
    const { step, turn, strikes, strikeLimit, points } = view;
    const all = (ids: readonly string[], mark: PlayerMark) => ids.map((id) => [id, mark] as const);
    // Later entries replace earlier ones.
    return Object.fromEntries([
        ...all(
            Object.keys(strikes).filter((id) => isOut(strikes, id, strikeLimit)),
            'out',
        ),
        ...(isOpen({ step }) ? all([turn], 'turn') : []),
        ...all(Object.keys(points ?? {}), 'correct'),
    ]);
}

export const marksForHost = (state: RoundState): PlayerMarks =>
    marksForPlayer({ ...viewFor(state), points: totalPoints(state) });

export const strikesOnTiles = ({
    strikes,
    strikeLimit,
}: Pick<RoundState, 'strikes' | 'strikeLimit'>): PlayerStrikes => ({ limit: strikeLimit, counts: strikes });
