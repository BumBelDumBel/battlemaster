import type { ReactNode } from 'react';
import type { LoadedBattle } from '@/application/battle/loadBattle.ts';
import type { BattleView } from '@/application/protocol/battleView.ts';
import { useTexts } from '../i18n/texts.ts';
import { useAssetUrl } from '../state/useAssetUrl.ts';
import { useBattleAssets } from '../state/useBattleAssets.ts';
import { HostTile, PlayerRow, type HostControls } from '../widgets/PlayerTile.tsx';
import styles from './Lobby.module.css';

interface LobbyProps {
    view: BattleView;
    battle: LoadedBattle | null;
    host?: HostControls;
    /** The code for the host, or the choice of the file for players. */
    children: ReactNode;
}

export function Lobby({ view, battle, host, children }: LobbyProps) {
    const t = useTexts();
    return (
        <div className={`${styles.lobby} bm-lobby`}>
            <div className={styles.top}>
                <section className={styles.about}>
                    {battle?.battle.assets.logo ? (
                        <Logo battle={battle} path={battle.battle.assets.logo} />
                    ) : (
                        <h2 className={`${styles.name} bm-battle-name`}>{view.battleName}</h2>
                    )}
                    {battle?.battle.description && (
                        <p className={`${styles.description} bm-battle-description`}>
                            {battle.battle.description}
                        </p>
                    )}
                </section>
                <aside className={styles.side}>
                    {view.you !== null && <HostTile name={view.hostName} />}
                    <div className={styles.actions}>{children}</div>
                </aside>
            </div>
            {view.players.length === 0 ? (
                <p className={styles.empty}>{t('lobby.noPlayers')}</p>
            ) : (
                <PlayerRow
                    players={view.players}
                    you={view.you}
                    // Players without the file also see this view while the battle is already running.
                    inLobby={view.phase === 'lobby'}
                    host={host}
                />
            )}
        </div>
    );
}

function Logo({ battle, path }: { battle: LoadedBattle; path: string }) {
    const logo = useAssetUrl(useBattleAssets(battle, 'battle'), path);
    if (logo.status === 'loading') return null;
    return logo.status === 'loaded' ? (
        <img className={`${styles.logo} bm-battle-logo`} src={logo.url} alt={battle.battle.name} />
    ) : (
        <h2 className={`${styles.name} bm-battle-name`}>{battle.battle.name}</h2>
    );
}
