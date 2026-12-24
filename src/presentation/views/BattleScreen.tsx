import type { ReactNode } from 'react';
import type { LoadedBattle } from '@/application/battle/loadBattle.ts';
import type { BattleView } from '@/application/protocol/battleView.ts';
import type { PlayerMarks } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { HostTile, PlayerRow, type HostControls } from '../widgets/PlayerTile.tsx';
import { TopBar } from '../widgets/TopBar.tsx';
import styles from './BattleScreen.module.css';
import { BattleTheme } from './BattleTheme.tsx';

function useTitle({ phase, game }: BattleView): string {
    const t = useTexts();
    if (phase === 'lobby') return t('lobby.title');
    if (phase === 'gameResults' || phase === 'battleResults' || !game) return t('results.title');
    return t('battle.gameTitle', { number: game.index + 1, name: game.name });
}

interface BattleScreenProps {
    view: BattleView;
    /** Null as long as a player has not chosen the file. */
    battle: LoadedBattle | null;
    /** Milliseconds to the host. Undefined for the host. */
    ping?: number | null;
    /** What the current game says about the players. */
    marks: PlayerMarks;
    /** What only the host can see and do. */
    host?: HostControls;
    onBack(): void;
    topBarExtra?: ReactNode;
    /** Important messages, shown above everything else. */
    notices?: ReactNode;
    /** A `Stage`. */
    children: ReactNode;
}

/**
 * The frame around everything from the lobby up to the final results. Host and players are part of it, so
 * that everyone can always see each other, no matter which view or game is shown.
 */
export function BattleScreen({
    view,
    battle,
    ping,
    marks,
    host,
    onBack,
    topBarExtra,
    notices,
    children,
}: BattleScreenProps) {
    const t = useTexts();
    const title = useTitle(view);
    const { phase, players, you, hostName } = view;
    const isLobby = phase === 'lobby';
    const areResults = phase === 'gameResults' || phase === 'battleResults';
    return (
        <div className={`${styles.screen} bm-battle`} data-phase={phase}>
            {battle && <BattleTheme battle={battle} />}
            <TopBar title={title} onBack={onBack} autoHide={!isLobby}>
                {topBarExtra}
            </TopBar>
            <div className={styles.content}>
                {ping !== undefined && (
                    <p className={`${styles.ping} bm-ping`} aria-label={t('ping.explained')}>
                        {ping === null ? t('ping.unknown') : t('ping.value', { ping })}
                    </p>
                )}
                <div className={styles.notices}>{notices}</div>
                <div className={styles.view}>
                    <div className={`${styles.stage} bm-stage`}>
                        {children}
                        <div className={styles.host}>
                            <HostTile name={hostName} isOwn={you === null} />
                        </div>
                        <div className={styles.players}>
                            {players.length === 0 ? (
                                <p className={styles.nobody}>{t('lobby.noPlayers')}</p>
                            ) : (
                                <PlayerRow
                                    players={players}
                                    you={you}
                                    inLobby={isLobby}
                                    // The results have their own list with points.
                                    showPoints={!isLobby && !areResults}
                                    marks={marks}
                                    host={host}
                                />
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
