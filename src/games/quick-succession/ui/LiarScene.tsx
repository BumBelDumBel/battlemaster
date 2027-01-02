import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { usePictures } from '@/presentation/state/usePictures.ts';
import { QuestionBlock, QuestionText } from '@/presentation/widgets/Question.tsx';
import type { LiarView } from '../logic/liar.ts';
import type { LiarRound } from '../logic/schema.ts';
import { Overview } from './Overview.tsx';
import { LargeItem, StageNote, StartCountdown, Verdict } from './Stage.tsx';
import { useGameTexts } from './texts.ts';

interface LiarSceneProps {
    round: LiarRound;
    view: LiarView;
    players: readonly PlayerInfo[];
    assets: AssetSource;
    hostNow(): number;
}

/** The statement with the current item. The same for the host and all players. */
export function LiarScene(props: LiarSceneProps) {
    return (
        <>
            <QuestionBlock>
                <QuestionText>{props.round.statement}</QuestionText>
            </QuestionBlock>
            <Content {...props} />
        </>
    );
}

function Content({ round, view, players, assets, hostNow }: LiarSceneProps) {
    const t = useGameTexts();
    const names = useNames(players);
    const { step, position, until, isLiar, results } = view;
    const upcoming = [position, position + 1];
    const pictures = usePictures(
        assets,
        (results ? results.map(({ item }) => item) : upcoming).map((item) => round.items[item]?.image),
    );
    const item = round.items[position];
    switch (step) {
        case 'ready':
            return <StageNote>{t('play.ready')}</StageNote>;
        case 'paused':
            return <StageNote>{t('play.paused')}</StageNote>;
        case 'countdown':
            return until === null ? null : <StartCountdown until={until} hostNow={hostNow} />;
        case 'finished':
            return (
                <Overview
                    label={t('liar.list')}
                    pictures={pictures}
                    empty={<StageNote>{t('play.nothingShown')}</StageNote>}
                    entries={(results ?? []).map(({ item: index, isLiar: wasLiar, buzzedBy }) => ({
                        key: index,
                        item: round.items[index] ?? {},
                        icon: wasLiar ? 'mask' : 'check',
                        isWrong: wasLiar,
                        meaning: wasLiar ? t('liar.isLiar') : t('liar.isTruth'),
                        details:
                            buzzedBy === null
                                ? []
                                : [
                                      {
                                          text: t('liar.buzzedBy', { names: names([buzzedBy]) }),
                                          tone: wasLiar ? 'right' : 'wrong',
                                      },
                                  ],
                    }))}
                />
            );
        default:
            return (
                item && (
                    <LargeItem
                        // Starts the animation again.
                        key={position}
                        id={String(position)}
                        item={item}
                        pictures={pictures}
                        isRight={isLiar === null ? undefined : !isLiar}
                    >
                        {isLiar !== null && (
                            <Verdict isRight={!isLiar} {...(isLiar && { icon: 'mask' })}>
                                {isLiar ? t('liar.isLiar') : t('liar.isTruth')}
                            </Verdict>
                        )}
                    </LargeItem>
                )
            );
    }
}
