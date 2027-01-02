import type { PlayerMarks } from '@/presentation/gameModules/gameUi.ts';
import { currentBuzz, type LiarView } from '../logic/liar.ts';
import type { PlayerView, RoundState } from '../logic/round.ts';

export const marksForPlayer = (view: PlayerView): PlayerMarks => marksOfLiar(view);

export const marksForHost = (state: RoundState): PlayerMarks =>
    marksOfLiar({ ...state, buzzedBy: currentBuzz(state) });

function marksOfLiar({
    step,
    buzzedBy,
    isLiar,
}: Pick<LiarView, 'step' | 'buzzedBy' | 'isLiar'>): PlayerMarks {
    if (buzzedBy === null) return {};
    return { [buzzedBy]: step === 'buzzed' ? 'buzzed' : isLiar === true ? 'correct' : 'wrong' };
}
