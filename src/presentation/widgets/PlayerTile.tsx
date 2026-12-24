import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { PointKind } from '@/domain/battle/battle.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import type { PlayerMark, PlayerMarks } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { Avatar } from './Avatar.tsx';
import { IconButton } from './Button.tsx';
import { Icon, type IconName } from './Icon.tsx';
import styles from './PlayerTile.module.css';

/** What only the host can see and do. */
export interface HostControls {
    pings: Readonly<Record<string, number | null>>;
    onCorrect?(kind: PointKind, playerId: string, change: number): void;
    onRemove?(player: PlayerInfo): void;
}

interface PlayerTileProps {
    player: PlayerInfo;
    index: number;
    isOwn: boolean;
    /** In the lobby, the tile shows who is ready. */
    inLobby: boolean;
    showPoints: boolean;
    mark: PlayerMark | undefined;
    host: HostControls | undefined;
}

type TileState = PlayerMark | 'disconnected' | 'file-missing' | 'not-ready' | 'ready';

const STATE_ICONS: Partial<Record<TileState, IconName>> = {
    disconnected: 'offline',
    'file-missing': 'fileMissing',
    'not-ready': 'clock',
    ready: 'check',
    answered: 'check',
    correct: 'check',
    wrong: 'close',
};

function stateOf({ player, inLobby, mark }: PlayerTileProps): TileState | null {
    if (!player.connected) return 'disconnected';
    if (!player.fileLoaded) return 'file-missing';
    if (inLobby) return player.ready ? 'ready' : 'not-ready';
    return mark ?? null;
}

export function PlayerTile(props: PlayerTileProps) {
    const { player, index, isOwn, showPoints, host } = props;
    const t = useTexts();
    const state = stateOf(props);
    // Being disconnected is more important for the text, but the look still shows who has buzzed.
    const marks = [state, props.mark].filter((mark) => mark !== null && mark !== undefined);
    const icon = state && STATE_ICONS[state];
    const ping = host?.pings[player.id];

    return (
        <li
            className={`${styles.tile} bm-player-tile`}
            data-own={isOwn || undefined}
            {...Object.fromEntries(marks.map((mark) => [`data-${mark}`, true]))}
        >
            {host?.onRemove && (
                <span className={styles.remove}>
                    <IconButton
                        icon="close"
                        label={t('lobby.remove', { name: player.name })}
                        onClick={() => host.onRemove?.(player)}
                    />
                </span>
            )}
            <div className={`${styles.avatar} bm-player-avatar`}>
                <Avatar who={index} className={styles.figure} />
            </div>
            <div className={`${styles.plate} bm-player-plate`}>
                <div className={`${styles.name} bm-player-name`} title={player.name}>
                    {player.name}
                </div>
                {showPoints && (
                    <div className={styles.points}>
                        <Score kind="roundPoints" player={player} host={host} label={t('tile.roundPoints')} />
                        <Score
                            kind="battlePoints"
                            player={player}
                            host={host}
                            label={t('tile.battlePoints')}
                        />
                    </div>
                )}
                <div className={`${styles.status} bm-player-status`}>
                    {icon && <Icon name={icon} />}
                    {state
                        ? t(`tile.${state}`)
                        : ping !== undefined && ping !== null && t('ping.value', { ping })}
                </div>
            </div>
        </li>
    );
}

interface ScoreProps {
    kind: PointKind;
    player: PlayerInfo;
    host: HostControls | undefined;
    label: string;
}

function Score({ kind, player, host, label }: ScoreProps) {
    const value = player[kind];
    return (
        <div
            className={`${styles.score} ${kind === 'battlePoints' ? styles.battleScore : ''} bm-player-points`}
            data-kind={kind}
        >
            <span className={styles.scoreValue}>{formatNumber(value)}</span>
            <span className={styles.scoreLabel}>{label}</span>
            {host?.onCorrect && <PointButtons kind={kind} player={player} onCorrect={host.onCorrect} />}
        </div>
    );
}

interface PointButtonsProps {
    kind: PointKind;
    player: PlayerInfo;
    onCorrect: NonNullable<HostControls['onCorrect']>;
}

/** Lets the host correct the points of a player. */
export function PointButtons({ kind, player, onCorrect }: PointButtonsProps) {
    const t = useTexts();
    return (
        <span className={styles.correction}>
            <IconButton
                small
                icon="minus"
                label={t(`tile.lower.${kind}`, { name: player.name })}
                disabled={player[kind] === 0}
                onClick={() => onCorrect(kind, player.id, -1)}
            />
            <IconButton
                small
                icon="plus"
                label={t(`tile.raise.${kind}`, { name: player.name })}
                onClick={() => onCorrect(kind, player.id, 1)}
            />
        </span>
    );
}

interface PlayerRowProps {
    players: readonly PlayerInfo[];
    you: string | null;
    inLobby: boolean;
    showPoints: boolean;
    marks: PlayerMarks;
    host?: HostControls | undefined;
}

export function PlayerRow({ players, you, inLobby, showPoints, marks, host }: PlayerRowProps) {
    return (
        <ul className={`${styles.row} bm-player-row`} data-crowded={players.length > 8 || undefined}>
            {players.map((player, index) => (
                <PlayerTile
                    key={player.id}
                    player={player}
                    index={index}
                    isOwn={player.id === you}
                    inLobby={inLobby}
                    showPoints={showPoints}
                    mark={marks[player.id]}
                    host={host}
                />
            ))}
        </ul>
    );
}

/** Also shown to the host, just like players see themselves. */
export function HostTile({ name, isOwn }: { name: string; isOwn: boolean }) {
    const t = useTexts();
    return (
        <div className={`${styles.tile} ${styles.host} bm-host-tile`} data-own={isOwn || undefined}>
            <div className={`${styles.avatar} bm-player-avatar`}>
                <Avatar who="host" className={styles.figure} />
            </div>
            <div className={`${styles.plate} bm-player-plate`}>
                <div className={`${styles.name} bm-player-name`} title={name}>
                    {name}
                </div>
                <div className={styles.status}>{t('tile.host')}</div>
            </div>
        </div>
    );
}
