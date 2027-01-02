import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { usePictures } from '@/presentation/state/usePictures.ts';
import { questionsOf } from '../logic/pool.ts';
import type { RapidResult, RapidView } from '../logic/rapid.ts';
import type { Game, RapidRound } from '../logic/schema.ts';
import { Overview, type OverviewEntry } from './Overview.tsx';
import { LargeItem, StageNote, StartCountdown, Verdict } from './Stage.tsx';
import styles from './Stage.module.css';
import { useGameTexts } from './texts.ts';

interface RapidSceneProps {
    game: Game;
    round: RapidRound;
    view: RapidView;
    players: readonly PlayerInfo[];
    assets: AssetSource;
    hostNow(): number;
}

/** The current question, or all of them at the end. The same for the host and all players. */
export function RapidScene({ game, round, view, players, assets, hostNow }: RapidSceneProps) {
    const t = useGameTexts();
    const detailsOf = useResultDetails(players);
    const { step, position, until, result, results } = view;
    const questions = questionsOf(game, round, view);
    // The next one is loaded while the current one is shown, so that everyone has the same time.
    const needed = results ? results.map(({ question }) => question) : [position, position + 1];
    const pictures = usePictures(
        assets,
        needed.map((index) => questions[index]?.image),
    );
    const question = questions[position];
    switch (step) {
        case 'ready':
            return <StageNote>{t('kinds.rapid')}</StageNote>;
        case 'paused':
            return <StageNote>{t('play.paused')}</StageNote>;
        case 'countdown':
            return until === null ? null : <StartCountdown until={until} hostNow={hostNow} />;
        case 'finished':
            return (
                <Overview
                    label={t('rapid.list')}
                    pictures={pictures}
                    empty={<StageNote>{t('play.nothingShown')}</StageNote>}
                    entries={(results ?? []).map((played) => ({
                        key: played.question,
                        item: questions[played.question] ?? {},
                        icon: played.solution ? 'check' : 'close',
                        isWrong: !played.solution,
                        meaning: played.solution ? t('rapid.true') : t('rapid.false'),
                        details: detailsOf(played),
                    }))}
                />
            );
        default:
            return (
                question && (
                    <>
                        <p className={`${styles.counter} bm-question-number`}>
                            {t('rapid.question', { number: numberOf(view) })}
                        </p>
                        <LargeItem
                            // Starts the animation again.
                            key={position}
                            id={String(position)}
                            item={question}
                            pictures={pictures}
                            isRight={result?.solution}
                        >
                            {result && (
                                <Verdict isRight={result.solution}>
                                    {result.solution ? t('rapid.true') : t('rapid.false')}
                                </Verdict>
                            )}
                        </LargeItem>
                    </>
                )
            );
    }
}

/** Skipped questions do not count. */
export const numberOf = ({ position, skipped }: Pick<RapidView, 'position' | 'skipped'>) =>
    position - skipped + 1;

/** Who has answered what. */
function useResultDetails(players: readonly PlayerInfo[]) {
    const t = useGameTexts();
    const names = useNames(players);
    return ({ answers, solution, wrong }: RapidResult): OverviewEntry['details'] => {
        const of = (value: boolean) => Object.keys(answers).filter((id) => answers[id] === value);
        const right = of(solution);
        const isWrong = of(!solution);
        const missing = wrong.filter((id) => answers[id] === undefined);
        return [
            ...(right.length > 0
                ? [{ text: t('rapid.right', { names: names(right) }), tone: 'right' as const }]
                : []),
            ...(isWrong.length > 0
                ? [{ text: t('rapid.wrong', { names: names(isWrong) }), tone: 'wrong' as const }]
                : []),
            ...(missing.length > 0
                ? [{ text: t('rapid.noAnswer', { names: names(missing) }), tone: 'wrong' as const }]
                : []),
        ];
    };
}
