import type { CSSProperties, ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import type { PlayerMark, PlayerMarks, PlayerStrikes } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { Avatar } from './Avatar.tsx';
import { avatarColor } from './avatarColor.ts';
import { IconButton } from './Button.tsx';
import { ContextMenu, useMenuAnchor, type MenuContent } from './ContextMenu.tsx';
import { Icon, type IconName } from './Icon.tsx';
import styles from './PlayerTile.module.css';

/** What only the host can see and do. */
export interface HostControls {
    pings: Readonly<Record<string, number | null>>;
    onRemove?(player: PlayerInfo): void;
    /** For a right click on a player. Null if there is nothing to do. */
    menuOf(player: PlayerInfo): MenuContent | null;
    /** An open menu disappears as soon as this changes, e.g. with the next round. */
    menuScope: string;
}

/** How round points are shown: as a number, or as one dot for each point that is needed. */
export type PointsLook = { type: 'none' } | { type: 'number' } | { type: 'dots'; count: number };

interface PlayerTileProps {
    player: PlayerInfo;
    index: number;
    isOwn: boolean;
    /** In the lobby, the tile shows who is ready. */
    inLobby: boolean;
    pointsLook: PointsLook;
    mark: PlayerMark | undefined;
    strikes: { count: number; limit: number } | undefined;
    /** The player could win the game or the battle next. */
    matchPoint: 'game' | 'battle' | undefined;
    host: HostControls | undefined;
    /** Shown above the avatar. */
    above: ReactNode;
}

type TileState = Exclude<PlayerMark, 'answered'> | 'disconnected' | 'file-missing' | 'not-ready' | 'ready';

const STATE_ICONS: Partial<Record<TileState, IconName>> = {
    disconnected: 'offline',
    'file-missing': 'fileMissing',
    'not-ready': 'clock',
    ready: 'check',
    correct: 'check',
    wrong: 'close',
    banned: 'banned',
    out: 'close',
};

function stateOf({ player, inLobby, mark }: PlayerTileProps): TileState | null {
    if (!player.connected) return 'disconnected';
    if (!player.fileLoaded) return 'file-missing';
    if (inLobby) return player.ready ? 'ready' : 'not-ready';
    // The glow and the answer above the avatar are enough.
    return mark === undefined || mark === 'answered' ? null : mark;
}

function PlayerTile(props: PlayerTileProps) {
    const { player, index, isOwn, pointsLook, strikes, matchPoint, host, above } = props;
    const t = useTexts();
    const state = stateOf(props);
    const { anchor, openAt, close } = useMenuAnchor();
    const menu = host?.menuOf(player) ?? null;
    const scope = host?.menuScope ?? '';
    // Being disconnected is more important for the text, but the look still shows who has buzzed.
    const marks = [state, props.mark].filter((mark) => mark !== null && mark !== undefined);
    const icon = state && STATE_ICONS[state];
    const ping = host?.pings[player.id];
    const status = state
        ? t(`tile.${state}`)
        : ping !== undefined && ping !== null && t('ping.value', { ping });

    return (
        <li
            className={`${styles.tile} bm-player-tile`}
            data-own={isOwn || undefined}
            data-match-point={matchPoint}
            title={matchPoint && t(`matchPoint.${matchPoint}`)}
            // The menu can also be opened with the keyboard.
            tabIndex={menu ? 0 : undefined}
            onContextMenu={menu ? (event) => openAt(event, scope) : undefined}
            {...Object.fromEntries(marks.map((mark) => [`data-${mark}`, true]))}
        >
            {menu && anchor?.target === scope && (
                <ContextMenu key={anchor.id} anchor={anchor} onClose={close} {...menu} />
            )}
            {matchPoint && <span className={`${styles.beam} bm-match-point-glow`} aria-hidden="true" />}
            {above}
            <div className={styles.figure}>
                {host?.onRemove && (
                    <span className={styles.remove}>
                        <IconButton
                            icon="close"
                            className={styles.removeButton}
                            label={t('lobby.remove', { name: player.name })}
                            onClick={() => host.onRemove?.(player)}
                        />
                    </span>
                )}
                <Portrait who={index} />
                {status && (
                    <div className={`${styles.status} bm-player-status`} data-quiet={!state || undefined}>
                        {icon && <Icon name={icon} />}
                        {status}
                    </div>
                )}
                <div className={`${styles.plate} bm-player-plate`}>
                    <div className={`${styles.name} bm-player-name`} title={player.name}>
                        {player.name}
                    </div>
                    {pointsLook.type === 'number' && (
                        <div
                            className={`${styles.points} bm-player-points`}
                            aria-label={t('tile.roundPoints', { count: player.roundPoints })}
                            role="img"
                        >
                            {formatNumber(player.roundPoints)}
                        </div>
                    )}
                </div>
                {strikes && <StrikeMarks {...strikes} />}
                {pointsLook.type === 'dots' && <Dots points={player.roundPoints} count={pointsLook.count} />}
            </div>
        </li>
    );
}

function Portrait({ who }: { who: number | 'host' }) {
    return (
        <div
            className={`${styles.avatar} bm-player-avatar`}
            style={{ '--avatar-color': avatarColor(who) } as CSSProperties}
        >
            <Avatar who={who} className={styles.person} />
        </div>
    );
}

function Dots({ points, count }: { points: number; count: number }) {
    const t = useTexts();
    return (
        <div
            className={`${styles.dots} bm-player-dots`}
            role="img"
            aria-label={t('tile.roundPoints', { count: points })}
        >
            {Array.from({ length: count }, (_, index) => (
                <span
                    key={index}
                    className={`${styles.dot} bm-player-dot`}
                    data-won={index < points || undefined}
                />
            ))}
        </div>
    );
}

/** Those that are still possible are shown as well, so that nothing moves if there is a new one. */
function StrikeMarks({ count, limit }: { count: number; limit: number }) {
    const t = useTexts();
    return (
        <div
            className={`${styles.strikes} bm-player-strikes`}
            role="img"
            aria-label={t('tile.strikes', { count, limit })}
        >
            {Array.from({ length: limit }, (_, index) => (
                <span
                    key={index}
                    className={`${styles.strike} bm-player-strike`}
                    data-given={index < count || undefined}
                >
                    <Icon name="close" />
                </span>
            ))}
        </div>
    );
}

interface PlayerRowProps {
    players: readonly PlayerInfo[];
    you: string | null;
    inLobby: boolean;
    pointsLook: PointsLook;
    marks: PlayerMarks;
    strikes?: PlayerStrikes | undefined;
    /** Who could win next, and what. */
    matchPoint: readonly string[];
    matchPointOf: 'game' | 'battle';
    host?: HostControls | undefined;
    /** Leaves room in the middle, e.g. for the buzzer. */
    hasCenter: boolean;
    renderAbove?: ((player: PlayerInfo) => ReactNode) | undefined;
}

export function PlayerRow({
    players,
    you,
    marks,
    strikes,
    matchPoint,
    matchPointOf,
    hasCenter,
    renderAbove,
    ...rest
}: PlayerRowProps) {
    // With an odd number, the additional player is on the left.
    const half = Math.ceil(players.length / 2);
    // The host has less space, as the whole right side is for buttons.
    const mostInOneRow = hasCenter && rest.host ? 6 : 8;
    const groups = hasCenter ? [players.slice(0, half), players.slice(half)] : [players];
    return (
        <div
            className={`${styles.row} bm-player-row`}
            data-center={hasCenter || undefined}
            data-crowded={players.length > mostInOneRow || undefined}
        >
            {groups.map((group, side) => (
                <ul key={side} className={styles.group}>
                    {group.map((player, position) => (
                        <PlayerTile
                            key={player.id}
                            player={player}
                            index={side * half + position}
                            isOwn={player.id === you}
                            mark={marks[player.id]}
                            strikes={
                                strikes && { limit: strikes.limit, count: strikes.counts[player.id] ?? 0 }
                            }
                            matchPoint={matchPoint.includes(player.id) ? matchPointOf : undefined}
                            above={renderAbove?.(player)}
                            {...rest}
                            host={rest.host}
                        />
                    ))}
                </ul>
            ))}
        </div>
    );
}

/** Also shown to the host, just like players see themselves. */
export function HostTile({ name, isOwn }: { name: string; isOwn: boolean }) {
    const t = useTexts();
    return (
        <div className={`${styles.tile} ${styles.host} bm-host-tile`} data-own={isOwn || undefined}>
            <div className={styles.figure}>
                <Portrait who="host" />
                <div className={`${styles.status} bm-player-status`} data-quiet>
                    {t('tile.host')}
                </div>
                <div className={`${styles.plate} bm-player-plate`}>
                    <div className={`${styles.name} bm-player-name`} title={name}>
                        {name}
                    </div>
                </div>
            </div>
        </div>
    );
}
