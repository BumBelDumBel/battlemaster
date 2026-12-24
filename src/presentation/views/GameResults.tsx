import type { ReactNode } from 'react';
import type { BattleView } from '@/application/protocol/battleView.ts';
import type { WinConditionType } from '@/domain/battle/winCondition.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { useTexts } from '../i18n/texts.ts';
import { useNames } from '../state/useNames.ts';
import { PointButtons, type HostControls } from '../widgets/PlayerTile.tsx';
import { Stage } from '../widgets/Stage.tsx';
import { Standings } from '../widgets/Standings.tsx';
import styles from './Results.module.css';

interface GameResultsProps {
    view: BattleView;
    /** Undefined as long as a player has not chosen the file. */
    winCondition: WinConditionType | undefined;
    onCorrect?: HostControls['onCorrect'];
    /** The button of the host, or a text for the players. */
    children: ReactNode;
}

/** The break between two games. */
export function GameResults({ view, winCondition, onCorrect, children }: GameResultsProps) {
    const t = useTexts();
    const names = useNames(view.players);
    const lastGame = view.finishedGames.at(-1);
    const left = view.game?.gamesLeft ?? 0;
    const values = { count: left };
    return (
        <Stage
            className={`${styles.results} bm-game-results`}
            side={<div className={styles.actions}>{children}</div>}
        >
            {lastGame && (
                <div className={styles.headline}>
                    <h2 className={`${styles.winner} bm-winner`}>
                        {t(lastGame.winners.length === 1 ? 'results.winner' : 'results.winners', {
                            names: names(lastGame.winners),
                            game: lastGame.name,
                        })}
                    </h2>
                    <p className={styles.sub}>
                        {t('results.points', { count: lastGame.battlePoints })}
                        {' · '}
                        {left === 0
                            ? t('results.noneLeft')
                            : winCondition === 'playAll'
                              ? t('results.left', values)
                              : t('results.leftAtMost', values)}
                    </p>
                </div>
            )}
            <div className={styles.standings}>
                <Standings
                    players={view.players}
                    you={view.you}
                    winners={lastGame?.winners ?? []}
                    controls={
                        onCorrect &&
                        ((player) => (
                            <PointButtons kind="battlePoints" player={player} onCorrect={onCorrect} />
                        ))
                    }
                />
            </div>
        </Stage>
    );
}

interface BattleResultsProps {
    view: BattleView;
    children: ReactNode;
}

/** The final results. Everyone leaves them on their own. */
export function BattleResults({ view, children }: BattleResultsProps) {
    const t = useTexts();
    const names = useNames(view.players);
    return (
        <Stage
            className={`${styles.results} ${styles.final} bm-battle-results`}
            side={<div className={styles.actions}>{children}</div>}
        >
            <h2 className={`${styles.winner} ${styles.headline} bm-winner`}>
                {t(view.winners.length === 1 ? 'results.battleWinner' : 'results.battleWinners', {
                    names: names(view.winners),
                })}
            </h2>
            <div className={styles.columns}>
                <section className={styles.column}>
                    <h3>{t('results.standings')}</h3>
                    <Standings players={view.players} you={view.you} winners={view.winners} />
                </section>
                <section className={styles.column}>
                    <h3>{t('results.games')}</h3>
                    <ol className={styles.games}>
                        {view.finishedGames.map((game, index) => (
                            <li key={index} className={`${styles.game} bm-finished-game`}>
                                <span className={styles.gameNumber}>{formatNumber(index + 1)}</span>
                                <span className={styles.gameName}>{game.name}</span>
                                <span className={styles.gameWinners}>{names(game.winners)}</span>
                                <span className={styles.gamePoints}>
                                    {t('results.points', { count: game.battlePoints })}
                                </span>
                            </li>
                        ))}
                    </ol>
                </section>
            </div>
        </Stage>
    );
}
