import { useEffect, type ReactNode } from 'react';
import type { LoadedBattle } from '@/application/battle/loadBattle.ts';
import type { BattleView, PlayerInfo } from '@/application/protocol/battleView.ts';
import type { RoundTime } from '@/application/hosting/HostSession.ts';
import type { PlayerMarks, PlayerStrikes } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { useGameModule } from '../state/services.ts';
import { isInTextField } from '../widgets/ContextMenu.tsx';
import { HostTile, PlayerRow, type HostControls, type PointsLook } from '../widgets/PlayerTile.tsx';
import { QuestionTimer } from '../widgets/QuestionTimer.tsx';
import { TopBar } from '../widgets/TopBar.tsx';
import styles from './BattleScreen.module.css';
import { BattleTheme } from './BattleTheme.tsx';

function useTitle({ phase, game }: BattleView): string {
    const t = useTexts();
    if (phase === 'lobby') return t('lobby.title');
    if (phase === 'gameResults' || phase === 'battleResults' || !game) return t('results.title');
    if (game.isTiebreaker) return t('battle.tiebreakerGameTitle', { name: game.name });
    return t('battle.gameTitle', { number: game.index + 1, name: game.name });
}

function usePointsLook({ phase, game, players }: BattleView, battle: LoadedBattle | null): PointsLook {
    const loaded = battle?.games[game?.index ?? 0];
    const module = useGameModule(loaded?.logic.type);
    // The results have their own list with points.
    const hasPoints = phase === 'announcement' || phase === 'intro' || phase === 'round';
    if (!hasPoints) return { type: 'none' };
    // The tied players might already have all dots, so nobody would see who is ahead.
    if (typeof game?.tiebreakerIndex === 'number') return { type: 'number' };
    const count = loaded && module?.ui.pointDots?.(loaded.game);
    // Nobody would see how many more points someone has than there are dots.
    const fits = players.every(({ roundPoints }) => roundPoints <= (count ?? 0));
    return count && fits ? { type: 'dots', count } : { type: 'number' };
}

/** The menu of the browser would show pictures as a file, although they might still be hidden. */
function useBlockedBrowserMenu() {
    useEffect(() => {
        const block = (event: MouseEvent) => {
            if (!isInTextField(event.target)) event.preventDefault();
        };
        window.addEventListener('contextmenu', block);
        return () => window.removeEventListener('contextmenu', block);
    }, []);
}

interface BattleScreenProps {
    view: BattleView;
    /** Null as long as a player has not chosen the file. */
    battle: LoadedBattle | null;
    /** Milliseconds to the host. Undefined for the host. */
    ping?: number | null;
    /** For the host, how long the current round has been going on. */
    roundTime?: RoundTime | null;
    /** Shown in the upper right corner, below the time of the round. */
    corner?: ReactNode;
    /** Takes some space at the side from everything else. */
    panel?: ReactNode;
    /** What the current game says about the players. */
    marks: PlayerMarks;
    strikes?: PlayerStrikes | undefined;
    /** See `usesCenter` of the game. */
    usesCenter?: boolean | undefined;
    /** What only the host can see and do. */
    host?: HostControls;
    /** What the current game shows above the avatar of a player. */
    renderAbove?: ((player: PlayerInfo) => ReactNode) | undefined;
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
    roundTime,
    corner,
    panel,
    marks,
    strikes,
    usesCenter = false,
    host,
    renderAbove,
    onBack,
    topBarExtra,
    notices,
    children,
}: BattleScreenProps) {
    const t = useTexts();
    const title = useTitle(view);
    useBlockedBrowserMenu();
    const { phase, players, you, hostName, matchPoint } = view;
    const isLobby = phase === 'lobby';
    const isRound = phase === 'round';
    const pointsLook = usePointsLook(view, battle);
    return (
        <div className={`${styles.screen} bm-battle`} data-phase={phase}>
            {battle && <BattleTheme battle={battle} view={view} />}
            <TopBar title={title} onBack={onBack} autoHide={!isLobby}>
                {topBarExtra}
            </TopBar>
            <div className={styles.content} data-panel={panel ? true : undefined}>
                {ping !== undefined && (
                    <p className={`${styles.ping} bm-ping`} aria-label={t('ping.explained')}>
                        {ping === null ? t('ping.unknown') : t('ping.value', { ping })}
                    </p>
                )}
                <div className={styles.corner}>
                    {/* A new instance for every round, so that it starts at zero right away. */}
                    {roundTime && <QuestionTimer key={roundTime.since} time={roundTime} />}
                    {corner}
                </div>
                <div className={styles.notices}>{notices}</div>
                <div className={styles.view}>
                    <div
                        className={`${styles.stage} bm-stage`}
                        data-round={isRound ? (host ? 'host' : 'player') : undefined}
                        data-uses-center={(isRound && usesCenter) || undefined}
                    >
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
                                    pointsLook={pointsLook}
                                    marks={marks}
                                    strikes={strikes}
                                    matchPoint={matchPoint}
                                    matchPointOf={isRound ? 'game' : 'battle'}
                                    host={host}
                                    hasCenter={isRound && (usesCenter || !host)}
                                    renderAbove={renderAbove}
                                />
                            )}
                        </div>
                    </div>
                </div>
                {panel}
            </div>
        </div>
    );
}
