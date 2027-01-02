import { isOut } from '@/domain/strikes.ts';
import type { PlayerMark, PlayerMarks, PlayerStrikes } from '@/presentation/gameModules/gameUi.ts';
import { currentBuzz, type LiarView } from '../logic/liar.ts';
import { sumOf } from '../logic/points.ts';
import type { HigherLowerResult } from '../logic/higherLower.ts';
import type { RapidResult, RapidView } from '../logic/rapid.ts';
import type { PlayerView, RoundState } from '../logic/round.ts';

export const marksForPlayer = (view: PlayerView): PlayerMarks =>
    view.kind === 'liar' ? marksOfLiar(view) : marksWithStrikes(view);

export function marksForHost(state: RoundState): PlayerMarks {
    if (state.kind === 'liar') return marksOfLiar({ ...state, buzzedBy: currentBuzz(state) });
    const { step, answers, results, pointChanges } = state;
    return marksWithStrikes({
        ...state,
        answered: step === 'item' || step === 'choosing' ? Object.keys(answers) : [],
        result: step === 'reveal' || step === 'revealed' ? (results.at(-1) ?? null) : null,
        points: step === 'finished' ? sumOf(pointChanges) : null,
    });
}

function marksOfLiar({
    step,
    buzzedBy,
    isLiar,
}: Pick<LiarView, 'step' | 'buzzedBy' | 'isLiar'>): PlayerMarks {
    if (buzzedBy === null) return {};
    return { [buzzedBy]: step === 'buzzed' ? 'buzzed' : isLiar === true ? 'correct' : 'wrong' };
}

const all = (ids: readonly string[], mark: PlayerMark) => ids.map((id) => [id, mark] as const);

interface StrikeView extends Pick<RapidView, 'strikes' | 'strikeLimit' | 'answered' | 'points'> {
    result: Pick<RapidResult | HigherLowerResult, 'answers' | 'wrong'> | null;
}

function marksWithStrikes({ strikes, strikeLimit, answered, result, points }: StrikeView): PlayerMarks {
    const { answers = {}, wrong = [] } = result ?? {};
    // Later entries replace earlier ones.
    return Object.fromEntries([
        ...all(
            Object.keys(strikes).filter((id) => isOut(strikes, id, strikeLimit)),
            'out',
        ),
        ...all(answered, 'answered'),
        ...all(Object.keys(answers), 'correct'),
        ...all(wrong, 'wrong'),
        ...all(Object.keys(points ?? {}), 'correct'),
    ]);
}

/** Rounds of "Who's a liar?" have none. */
export const strikesOnTiles = (state: PlayerView | RoundState): PlayerStrikes | null =>
    state.kind === 'liar' ? null : { limit: state.strikeLimit, counts: state.strikes };
