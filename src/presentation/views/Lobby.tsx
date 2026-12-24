import type { ReactNode } from 'react';
import type { LoadedBattle } from '@/application/battle/loadBattle.ts';
import type { BattleView } from '@/application/protocol/battleView.ts';
import { useAssetUrl } from '../state/useAssetUrl.ts';
import { useBattleAssets } from '../state/useBattleAssets.ts';
import { Stage } from '../widgets/Stage.tsx';
import styles from './Lobby.module.css';

interface LobbyProps {
    view: BattleView;
    battle: LoadedBattle | null;
    /** The code for the host, or the choice of the file for players. */
    children: ReactNode;
}

export function Lobby({ view, battle, children }: LobbyProps) {
    return (
        <Stage
            className={`${styles.about} bm-lobby`}
            sideClassName={styles.side}
            side={<div className={styles.actions}>{children}</div>}
        >
            {battle?.battle.assets.logo ? (
                <Logo battle={battle} path={battle.battle.assets.logo} />
            ) : (
                <h2 className={`${styles.name} bm-battle-name`}>{view.battleName}</h2>
            )}
            {battle?.battle.description && (
                <p className={`${styles.description} bm-battle-description`}>{battle.battle.description}</p>
            )}
        </Stage>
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
