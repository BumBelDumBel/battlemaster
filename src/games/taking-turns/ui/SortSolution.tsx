import { formatUnitValue } from '@/domain/numbers/unitValues.ts';
import { isOnBoard } from '../logic/board.ts';
import { hasHiddenValue, isFinished, type HostAction, type RoundState } from '../logic/round.ts';
import type { SortRound } from '../logic/schema.ts';
import { allItems, pileOf, solutionOf } from '../logic/sort.ts';
import { itemName } from '@/domain/items.ts';
import { SolutionList } from './SolutionList.tsx';
import { useGameTexts } from './texts.ts';

interface SortSolutionProps {
    round: SortRound;
    state: RoundState;
    act(action: HostAction): void;
}

/** All items with their values, in the right order. */
export function SortSolution({ round, state, act }: SortSolutionProps) {
    const t = useGameTexts();
    const items = allItems(round);
    const pile = pileOf(round, state);
    const isDecided = state.step === 'decided';
    return (
        <SolutionList
            rows={solutionOf(round).map((item) => {
                const isMissing = pile.includes(item);
                const canShowValue = isDecided && hasHiddenValue(state, round, item);
                return {
                    key: item,
                    name: itemName(items[item] ?? {}),
                    mark: formatUnitValue(items[item]?.value ?? '', round),
                    ...(item >= round.items.length && { detail: t('sort.tiebreakerTag') }),
                    isDone: item === round.reference || isOnBoard(state, item) || isFinished(state),
                    isPlaced: state.placed?.item === item,
                    ...(isDecided && isMissing && { onShow: () => act({ type: 'show', item }) }),
                    ...(canShowValue && { onShow: () => act({ type: 'showValue', item }) }),
                };
            })}
        />
    );
}
