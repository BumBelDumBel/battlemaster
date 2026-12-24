import { useMemo, type ReactNode } from 'react';
import type { BattleView } from '@/application/protocol/battleView.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import type { PlayerMarks } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { GameStage, StageFrameContext } from '../widgets/GameStage.tsx';
import { PlayerRow, type HostControls } from '../widgets/PlayerTile.tsx';
import { QuestionBlock } from '../widgets/Question.tsx';
import styles from './RoundScreen.module.css';

interface RoundScreenProps {
    view: BattleView;
    marks: PlayerMarks;
    host?: HostControls;
    nextButton?: ReactNode;
    /** The view of the game. Null if there is nothing to show, e.g. right after resuming a battle. */
    children: ReactNode;
}

/** Everything around a round that is the same for all games. */
export function RoundScreen({ view, marks, host, nextButton = null, children }: RoundScreenProps) {
    const t = useTexts();
    const { game, hostName, players, you } = view;
    const frame = useMemo(
        () => ({ hostName, isHost: you === null, nextButton }),
        [hostName, you, nextButton],
    );
    return (
        <div className={`${styles.round} bm-round`}>
            {game && (
                <p className={`${styles.header} bm-round-number`}>
                    {t('battle.round', {
                        round: formatNumber(game.roundIndex + 1),
                        count: formatNumber(game.roundCount),
                    })}
                </p>
            )}
            <StageFrameContext value={frame}>
                {children ?? (
                    <GameStage
                        main={
                            <QuestionBlock>
                                <p className={styles.empty}>
                                    {view.roundFinished ? t('battle.roundOver') : t('battle.missingRound')}
                                </p>
                            </QuestionBlock>
                        }
                        side={null}
                    />
                )}
            </StageFrameContext>
            <PlayerRow players={players} you={you} marks={marks} host={host} />
        </div>
    );
}
