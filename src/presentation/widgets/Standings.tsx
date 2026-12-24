import type { ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { Avatar } from './Avatar.tsx';
import styles from './Standings.module.css';

interface StandingsProps {
    players: readonly PlayerInfo[];
    you: string | null;
    winners?: readonly string[];
    /** Shown behind the points of a player. */
    controls?: ((player: PlayerInfo) => ReactNode) | undefined;
}

/** All players sorted by battle points. Players with the same points share a place. */
export function Standings({ players, you, winners = [], controls }: StandingsProps) {
    const sorted = players
        .map((player, index) => ({ player, index }))
        .sort((a, b) => b.player.battlePoints - a.player.battlePoints);
    return (
        <ol className={`${styles.standings} bm-standings`}>
            {sorted.map(({ player, index }) => {
                const better = players.filter((other) => other.battlePoints > player.battlePoints);
                return (
                    <li
                        key={player.id}
                        className={`${styles.row} bm-standing`}
                        data-own={player.id === you || undefined}
                        data-winner={winners.includes(player.id) || undefined}
                    >
                        <span className={styles.place}>{better.length + 1}.</span>
                        <Avatar who={index} className={styles.avatar} />
                        <span className={styles.name}>{player.name}</span>
                        <span className={styles.points}>{formatNumber(player.battlePoints)}</span>
                        <span className={styles.controls}>{controls?.(player)}</span>
                    </li>
                );
            })}
        </ol>
    );
}
