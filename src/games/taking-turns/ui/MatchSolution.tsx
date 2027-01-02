import { itemKey } from '@/domain/items.ts';
import { progressOf, valuesOf } from '../logic/match.ts';
import { isFinished, type HostAction, type RoundState } from '../logic/round.ts';
import type { MatchRound } from '../logic/schema.ts';
import { itemName } from '@/domain/items.ts';
import { SolutionList, type SolutionRow } from './SolutionList.tsx';
import { useGameTexts } from './texts.ts';

interface MatchSolutionProps {
    round: MatchRound;
    state: RoundState;
    act(action: HostAction): void;
}

/** Which value belongs to which category, and then the baits. */
export function MatchSolution({ round, state, act }: MatchSolutionProps) {
    const t = useGameTexts();
    const progress = progressOf(round, state);
    const placedValue = state.placed && valuesOf(round)[state.placed.item];
    const placedPair = placedValue
        ? round.pairs.findIndex(
              ({ value }, index) => !progress[index]?.isDone && itemKey(value) === itemKey(placedValue),
          )
        : -1;
    const baits = [...round.categoryBaits, ...round.valueBaits];
    const rows: SolutionRow[] = [
        ...round.pairs.map(({ category, value }, index) => {
            const { move, isDone = false } = progress[index] ?? {};
            return {
                key: index,
                name: itemName(category),
                detail: <strong>{itemName(value)}</strong>,
                isDone: isDone || isFinished(state),
                isPlaced: index === placedPair,
                ...(state.step === 'decided' &&
                    move &&
                    !isDone && { onShow: () => act({ type: 'show', item: move.item }) }),
            };
        }),
        ...baits.map((item, index) => ({
            key: round.pairs.length + index,
            name: itemName(item),
            detail: t('match.bait'),
            isDone: isFinished(state),
            isPlaced: false,
        })),
    ];
    return <SolutionList rows={rows} />;
}
