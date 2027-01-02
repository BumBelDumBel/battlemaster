import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { formatUnitValue } from '@/domain/numbers/unitValues.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { usePictures } from '@/presentation/state/usePictures.ts';
import { QuestionBlock, QuestionText } from '@/presentation/widgets/Question.tsx';
import type { HigherLowerResult, HigherLowerView } from '../logic/higherLower.ts';
import type { HigherLowerRound } from '../logic/schema.ts';
import { isRightChoice, SOLUTION_ICONS, useChoiceLabel } from './choices.ts';
import { Comparison } from './Comparison.tsx';
import { Overview, type OverviewEntry } from './Overview.tsx';
import { StageNote } from './Stage.tsx';
import { useGameTexts } from './texts.ts';

interface HigherLowerSceneProps {
    round: HigherLowerRound;
    view: HigherLowerView;
    players: readonly PlayerInfo[];
    assets: AssetSource;
}

/** The question with both items, or with all of them at the end. The same for the host and all players. */
export function HigherLowerScene({ round, view, players, assets }: HigherLowerSceneProps) {
    const t = useGameTexts();
    const labelOf = useChoiceLabel(round);
    const detailsOf = useResultDetails(players);
    const { step, position, results } = view;
    // The first item has a value from the beginning, so there is nothing to guess.
    const played = results && results.length > 0 ? [{ item: 0, result: null }, ...results.map(withItem)] : [];
    const pictures = usePictures(
        assets,
        (results ? played.map(({ item }) => item) : [position - 1, position, position + 1]).map(
            (index) => round.items[index]?.image,
        ),
    );
    return (
        <>
            <QuestionBlock>
                <QuestionText>{round.question}</QuestionText>
            </QuestionBlock>
            {step === 'finished' ? (
                <Overview
                    label={t('higherLower.list')}
                    pictures={pictures}
                    empty={<StageNote>{t('play.nothingShown')}</StageNote>}
                    entries={played.map(({ item: index, result }) => {
                        const item = round.items[index] ?? {};
                        return {
                            key: index,
                            item,
                            icon: result ? SOLUTION_ICONS[result.solution] : 'minus',
                            isWrong: false,
                            meaning: result ? labelOf(result.solution) : t('higherLower.first'),
                            addition: formatUnitValue(item.value ?? 0, round),
                            details: result ? detailsOf(result) : [],
                        };
                    })}
                />
            ) : (
                <Comparison
                    round={round}
                    position={position}
                    isRevealed={step === 'revealed'}
                    pictures={pictures}
                />
            )}
        </>
    );
}

const withItem = (result: HigherLowerResult) => ({ item: result.item, result });

/** Who was right, and who was not. */
function useResultDetails(players: readonly PlayerInfo[]) {
    const t = useGameTexts();
    const names = useNames(players);
    return ({ answers, solution, wrong }: HigherLowerResult): OverviewEntry['details'] => {
        const right = Object.entries(answers)
            .filter(([, choice]) => isRightChoice(choice, solution))
            .map(([id]) => id);
        const mistakes = wrong.filter((id) => answers[id] !== undefined);
        const missing = wrong.filter((id) => answers[id] === undefined);
        return [
            ...(right.length > 0
                ? [{ text: t('rapid.right', { names: names(right) }), tone: 'right' as const }]
                : []),
            ...(mistakes.length > 0
                ? [{ text: t('rapid.wrong', { names: names(mistakes) }), tone: 'wrong' as const }]
                : []),
            ...(missing.length > 0
                ? [{ text: t('rapid.noAnswer', { names: names(missing) }), tone: 'wrong' as const }]
                : []),
        ];
    };
}
