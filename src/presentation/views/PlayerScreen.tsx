import { useState } from 'react';
import { useStore } from 'zustand';
import type { LoadedBattle } from '@/application/battle/loadBattle.ts';
import type { PlayerSession, PlayerState } from '@/application/playing/PlayerSession.ts';
import type { BattleView } from '@/application/protocol/battleView.ts';
import { useTexts } from '../i18n/texts.ts';
import { useGameModule } from '../state/services.ts';
import { useBattleAssets } from '../state/useBattleAssets.ts';
import { Button } from '../widgets/Button.tsx';
import { Notice } from '../widgets/Notice.tsx';
import { ConfirmDialog, Popup } from '../widgets/Popup.tsx';
import { BattleScreen } from './BattleScreen.tsx';
import { FileChooser } from './FileChooser.tsx';
import { GameAnnouncement } from './GameAnnouncement.tsx';
import { BattleResults, GameResults } from './GameResults.tsx';
import { Lobby } from './Lobby.tsx';
import styles from './Lobby.module.css';
import { RoundScreen } from './RoundScreen.tsx';

interface PlayerScreenProps {
    session: PlayerSession;
    onLeave(): void;
}

/** Everything a player sees from the lobby up to the final results. */
export function PlayerScreen({ session, onLeave }: PlayerScreenProps) {
    const t = useTexts();
    const state = useStore(session.store);
    const [isLeaving, setIsLeaving] = useState(false);
    const { status, view, file, ping } = state;
    if (!view) return null;

    const battle = file.type === 'loaded' ? file.battle : null;
    // At the end, it does not matter anymore whether the host is still there.
    const isOver = view.phase === 'battleResults';
    const leave = () => {
        session.leave();
        onLeave();
    };

    return (
        <>
            <BattleScreen
                view={view}
                battle={battle}
                ping={ping}
                onBack={() => {
                    if (isOver || view.phase === 'lobby') leave();
                    else setIsLeaving(true);
                }}
                notices={
                    <>
                        {status.type === 'reconnecting' && !isOver && (
                            <Notice tone="warning">{t('battle.connectionLost')}</Notice>
                        )}
                        {view.tied.length > 0 && <Notice tone="info">{t('tie.waiting')}</Notice>}
                    </>
                }
            >
                <PlayerPhase session={session} state={state} view={view} battle={battle} onLeave={leave} />
            </BattleScreen>
            {isLeaving && (
                <ConfirmDialog
                    title={t('battle.leaveQuestion')}
                    text={t('battle.leaveText')}
                    confirmLabel={t('battle.leaveConfirm')}
                    onConfirm={leave}
                    onCancel={() => setIsLeaving(false)}
                />
            )}
            {!isOver && <EndedPopup status={status} onLeave={leave} />}
        </>
    );
}

/** The connection has ended for good, and the player should know why. */
function EndedPopup({ status, onLeave }: { status: PlayerState['status']; onLeave(): void }) {
    const t = useTexts();
    const reason = () => {
        switch (status.type) {
            case 'removed':
            case 'closed':
            case 'replaced':
                return t(`ended.${status.type}`);
            case 'refused':
                return t(`join.errors.${status.reason}`);
            default:
                return null;
        }
    };
    const text = reason();
    if (text === null) return null;
    return (
        <Popup
            title={t('ended.title')}
            onSubmit={onLeave}
            onCancel={onLeave}
            actions={
                <Button type="submit" look="primary">
                    {t('ended.toMenu')}
                </Button>
            }
        >
            <p>{text}</p>
        </Popup>
    );
}

interface PlayerPhaseProps {
    session: PlayerSession;
    state: PlayerState;
    view: BattleView;
    battle: LoadedBattle | null;
    onLeave(): void;
}

function PlayerPhase({ session, state, view, battle, onLeave }: PlayerPhaseProps) {
    const t = useTexts();
    const own = view.players.find(({ id }) => id === view.you);

    if (view.phase === 'battleResults') {
        return (
            <BattleResults view={view}>
                <Button look="primary" size="large" onClick={onLeave}>
                    {t('results.toMenu')}
                </Button>
            </BattleResults>
        );
    }

    if (view.phase === 'lobby' || !battle) {
        return (
            <Lobby view={view} battle={battle}>
                {battle ? (
                    <>
                        <Button
                            look={own?.ready ? 'normal' : 'primary'}
                            size="large"
                            disabled={!own?.fileLoaded}
                            onClick={() => session.setReady(!own?.ready)}
                        >
                            {own?.ready ? t('lobby.notReady') : t('lobby.ready')}
                        </Button>
                        {own?.ready && <p className={styles.hint}>{t('lobby.waitForHost')}</p>}
                    </>
                ) : (
                    <FileChooser session={session} file={state.file} battleName={view.battleName} />
                )}
            </Lobby>
        );
    }

    if (view.phase === 'announcement') {
        return <GameAnnouncement number={(view.game?.index ?? 0) + 1} name={view.game?.name ?? ''} />;
    }
    if (view.phase === 'gameResults') {
        return (
            <GameResults view={view} winCondition={battle.battle.winCondition.type}>
                <p className={styles.hint}>{t('results.waitForHost')}</p>
            </GameResults>
        );
    }
    return <PlayerRound session={session} round={state.round} view={view} battle={battle} />;
}

interface PlayerRoundViewProps {
    session: PlayerSession;
    round: unknown;
    view: BattleView;
    battle: LoadedBattle;
}

function PlayerRound({ session, round, view, battle }: PlayerRoundViewProps) {
    const gameIndex = view.game?.index ?? 0;
    const roundIndex = view.game?.roundIndex ?? 0;
    const game = battle.games[gameIndex];
    const module = useGameModule(game?.logic.type);
    const assets = useBattleAssets(battle, gameIndex);
    const hasRound = game && module && round !== null;
    return (
        <RoundScreen view={view} marks={hasRound ? module.ui.marksForPlayer(round) : {}}>
            {hasRound ? (
                <module.ui.PlayerRound
                    key={`${gameIndex}-${roundIndex}`}
                    game={game.game}
                    roundIndex={roundIndex}
                    players={view.players}
                    assets={assets}
                    hostNow={() => session.hostNow()}
                    you={view.you ?? ''}
                    view={round}
                    act={(action) => session.gameAction(action)}
                />
            ) : null}
        </RoundScreen>
    );
}
