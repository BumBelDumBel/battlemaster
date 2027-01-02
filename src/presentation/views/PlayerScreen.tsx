import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import type { LoadedBattle } from '@/application/battle/loadBattle.ts';
import type { PlayerSession, PlayerState } from '@/application/playing/PlayerSession.ts';
import type { BattleView, PlayerInfo } from '@/application/protocol/battleView.ts';
import { useTexts } from '../i18n/texts.ts';
import { useServices } from '../state/services.ts';
import { usePreparation } from '../state/usePreparation.ts';
import { useBattleAssets } from '../state/useBattleAssets.ts';
import { Button } from '../widgets/Button.tsx';
import { Notice } from '../widgets/Notice.tsx';
import { ConfirmDialog, Popup } from '../widgets/Popup.tsx';
import { BattleScreen } from './BattleScreen.tsx';
import { FileChooser } from './FileChooser.tsx';
import { GameAnnouncement } from './GameAnnouncement.tsx';
import { GameIntro } from './GameIntro.tsx';
import { BattleResults, GameResults } from './GameResults.tsx';
import { Lobby } from './Lobby.tsx';
import styles from './Lobby.module.css';
import { RoundScreen, useCurrentRound, type CurrentRound } from './RoundScreen.tsx';

interface PlayerScreenProps {
    session: PlayerSession;
    onLeave(): void;
}

/** Everything a player sees from the lobby up to the final results. */
export function PlayerScreen({ session, onLeave }: PlayerScreenProps) {
    const t = useTexts();
    const state = useStore(session.store);
    const [isLeaving, setIsLeaving] = useState(false);
    const { preferences } = useServices();
    const { status, view, file, ping } = state;
    const battle = file.type === 'loaded' ? file.battle : null;
    const round = useCurrentRound(battle, view, state.round);
    const preparation = usePreparation(battle);
    // At the end, it does not matter anymore whether the host is still there.
    const isOver = view?.phase === 'battleResults';

    useEffect(() => {
        // Nobody can come back to a battle that is over, so its code would only be in the way.
        if (isOver && preferences.lastJoinCode === session.joinCode) {
            preferences.remember({ lastJoinCode: null });
        }
    }, [isOver, preferences, session]);

    if (!view) return null;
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
                marks={round ? round.module.ui.marksForPlayer(round.state) : {}}
                strikes={round?.module.ui.strikesForPlayer?.(round.state)}
                usesCenter={round?.module.ui.usesCenter?.(round.game.game, round.roundIndex)}
                renderAbove={
                    battle && round?.module.ui.PlayerBubble
                        ? (player) => (
                              <PlayerBubble
                                  session={session}
                                  view={view}
                                  battle={battle}
                                  round={round}
                                  player={player}
                              />
                          )
                        : undefined
                }
                onBack={() => {
                    if (isOver || view.phase === 'lobby') leave();
                    else setIsLeaving(true);
                }}
                notices={
                    <>
                        {status.type === 'reconnecting' && !isOver && (
                            <Notice tone="warning">{t('battle.connectionLost')}</Notice>
                        )}
                        {battle && preparation === 'failed' && !isOver && (
                            <Notice tone="warning">{t('battle.notPrepared')}</Notice>
                        )}
                        {view.tied.length > 0 && <Notice tone="info">{t('tie.waiting')}</Notice>}
                    </>
                }
            >
                <PlayerPhase
                    session={session}
                    state={state}
                    view={view}
                    battle={battle}
                    round={round}
                    isPrepared={preparation !== 'loading'}
                    onLeave={leave}
                />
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
            icon="offline"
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
    round: CurrentRound | null;
    /** Everything has been loaded, or cannot be. */
    isPrepared: boolean;
    onLeave(): void;
}

function PlayerPhase({ session, state, view, battle, round, isPrepared, onLeave }: PlayerPhaseProps) {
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
                            disabled={!own?.fileLoaded || !isPrepared}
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
        return <GameAnnouncement view={view} />;
    }
    if (view.phase === 'intro') {
        return (
            <GameIntro view={view} battle={battle}>
                <p>{t('intro.waitForHost')}</p>
            </GameIntro>
        );
    }
    if (view.phase === 'gameResults') {
        return (
            <GameResults view={view} winCondition={battle.battle.winCondition.type}>
                <p className={styles.hint}>{t('results.waitForHost')}</p>
            </GameResults>
        );
    }
    return (
        <RoundScreen view={view}>
            {round && <PlayerRound session={session} view={view} battle={battle} round={round} />}
        </RoundScreen>
    );
}

interface PlayerRoundViewProps {
    session: PlayerSession;
    view: BattleView;
    battle: LoadedBattle;
    round: CurrentRound;
}

function useRoundProps({ session, view, battle, round }: PlayerRoundViewProps) {
    const { game, gameIndex, roundIndex, state } = round;
    return {
        game: game.game,
        roundIndex,
        players: view.players,
        assets: useBattleAssets(battle, gameIndex),
        hostNow: () => session.hostNow(),
        view: state,
    };
}

function PlayerRound(props: PlayerRoundViewProps) {
    const { module, gameIndex, roundIndex } = props.round;
    const roundProps = useRoundProps(props);
    return (
        <module.ui.PlayerRound
            key={`${gameIndex}-${roundIndex}`}
            {...roundProps}
            you={props.view.you ?? ''}
            act={(action) => props.session.gameAction(action)}
        />
    );
}

function PlayerBubble({ player, ...props }: PlayerRoundViewProps & { player: PlayerInfo }) {
    const { ui } = props.round.module;
    const roundProps = useRoundProps(props);
    return ui.PlayerBubble && <ui.PlayerBubble player={player} {...roundProps} />;
}
