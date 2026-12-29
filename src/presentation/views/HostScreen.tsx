import { useCallback, useMemo, useState } from 'react';
import { useStore } from 'zustand';
import type { HostSession, HostState } from '@/application/hosting/HostSession.ts';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { useTexts } from '../i18n/texts.ts';
import { useServices } from '../state/services.ts';
import { usePreparation } from '../state/usePreparation.ts';
import { useBattleAssets } from '../state/useBattleAssets.ts';
import { Button } from '../widgets/Button.tsx';
import { Notice } from '../widgets/Notice.tsx';
import type { HostControls } from '../widgets/PlayerTile.tsx';
import type { CorrectPoints } from '../widgets/PointButtons.tsx';
import { ConfirmDialog } from '../widgets/Popup.tsx';
import { BattleScreen } from './BattleScreen.tsx';
import { GameAnnouncement } from './GameAnnouncement.tsx';
import { GameIntro } from './GameIntro.tsx';
import { BattleResults, GameResults } from './GameResults.tsx';
import { ClaimDialog, TieDialog } from './HostDialogs.tsx';
import { HostLobby } from './HostLobby.tsx';
import roundStyles from './RoundScreen.module.css';
import { RoundScreen, useCurrentRound, type CurrentRound } from './RoundScreen.tsx';

interface HostScreenProps {
    session: HostSession;
    onLeave(): void;
}

/** Everything the host sees from the lobby up to the final results. */
export function HostScreen({ session, onLeave }: HostScreenProps) {
    const t = useTexts();
    const { files } = useServices();
    const state = useStore(session.store);
    const [isLeaving, setIsLeaving] = useState(false);
    const [removing, setRemoving] = useState<PlayerInfo | null>(null);
    const { view, pings } = state;
    const isLobby = view.phase === 'lobby';
    const round = useCurrentRound(session.battle, view, state.round);
    const preparation = usePreparation(session.battle);
    const host: HostControls = useMemo(
        () => (isLobby && !view.resumed ? { pings, onRemove: setRemoving } : { pings }),
        [pings, isLobby, view.resumed],
    );
    const onCorrect: CorrectPoints = useCallback(
        (kind, playerId, change) => session.correctPoints(kind, playerId, change),
        [session],
    );

    const leave = () => {
        session.close();
        onLeave();
    };
    const download = () => {
        const progress = session.currentProgress();
        if (progress !== null) files.download(`${view.battleName}.bpg`, new Blob([progress]));
    };

    return (
        <>
            <BattleScreen
                view={view}
                battle={session.battle}
                marks={round ? round.module.ui.marksForHost(round.state) : {}}
                host={host}
                roundTime={state.roundTime}
                renderAbove={
                    round?.module.ui.HostBubble &&
                    ((player) => <HostBubble session={session} view={view} round={round} player={player} />)
                }
                onBack={() => {
                    // There is nothing left to lose at the end.
                    if (view.phase === 'battleResults') leave();
                    else setIsLeaving(true);
                }}
                topBarExtra={
                    !isLobby &&
                    !files.canWrite && (
                        <Button icon="download" onClick={download}>
                            {t('battle.downloadProgress')}
                        </Button>
                    )
                }
                notices={<HostNotices state={state} isUnprepared={preparation === 'failed'} />}
            >
                <HostPhase
                    session={session}
                    state={state}
                    round={round}
                    onCorrect={onCorrect}
                    onLeave={leave}
                />
            </BattleScreen>
            <TieDialog session={session} state={state} />
            <ClaimDialog session={session} state={state} />
            {removing && (
                <ConfirmDialog
                    title={t('lobby.removeQuestion', { name: removing.name })}
                    text={t('lobby.removeText')}
                    confirmLabel={t('common.remove')}
                    onConfirm={() => {
                        session.removePlayer(removing.id);
                        setRemoving(null);
                    }}
                    onCancel={() => setRemoving(null)}
                />
            )}
            {isLeaving && (
                <ConfirmDialog
                    title={isLobby ? t('lobby.leaveQuestion') : t('battle.endQuestion')}
                    text={isLobby ? t('lobby.leaveText') : t('battle.endText')}
                    confirmLabel={isLobby ? t('lobby.leaveConfirm') : t('battle.endConfirm')}
                    onConfirm={leave}
                    onCancel={() => setIsLeaving(false)}
                />
            )}
        </>
    );
}

function HostNotices({ state, isUnprepared }: { state: HostState; isUnprepared: boolean }) {
    const t = useTexts();
    const { joinCode, reachable, saveStatus, view } = state;
    const hasFile = saveStatus.file === 'saved';
    const hasBackup = saveStatus.backup === 'saved';
    return (
        <>
            {joinCode !== null && !reachable && view.phase !== 'battleResults' && (
                <Notice tone="warning">{t('battle.unreachable')}</Notice>
            )}
            {isUnprepared && view.phase !== 'battleResults' && (
                <Notice tone="warning">{t('battle.notPrepared')}</Notice>
            )}
            {saveStatus.file === 'failed' && hasBackup && (
                <Notice tone="warning">{t('battle.saveFailed')}</Notice>
            )}
            {saveStatus.backup === 'failed' && (
                <Notice tone={hasFile ? 'warning' : 'error'}>
                    {hasFile ? t('battle.backupFailed') : t('battle.nothingSaved')}
                </Notice>
            )}
        </>
    );
}

interface HostPhaseProps {
    session: HostSession;
    state: HostState;
    round: CurrentRound | null;
    onCorrect: CorrectPoints;
    onLeave(): void;
}

function HostPhase({ session, state, round, onCorrect, onLeave }: HostPhaseProps) {
    const t = useTexts();
    const { view, nextStep } = state;
    const nextButton = nextStep !== null && (
        <Button look="primary" size="large" onClick={() => session.moveOn()}>
            {nextStep === 'startRound' && typeof view.game?.tiebreakerIndex === 'number'
                ? t('battle.startTiebreaker')
                : nextStep === 'startRound'
                  ? t('battle.startRound', { number: (view.game?.roundIndex ?? 0) + 1 })
                  : t(`battle.${nextStep}`)}
        </Button>
    );

    const tiebreakerChoice = (
        <>
            <p className={roundStyles.tied}>{t('battle.tied')}</p>
            {nextButton}
            <Button onClick={() => session.skipTiebreakers()}>{t('battle.skipTiebreakers')}</Button>
        </>
    );

    switch (view.phase) {
        case 'lobby':
            return <HostLobby session={session} state={state} />;
        case 'announcement':
            return <GameAnnouncement view={view} />;
        case 'intro':
            return (
                <GameIntro view={view} battle={session.battle}>
                    <p>{t('intro.explain')}</p>
                    {nextButton}
                </GameIntro>
            );
        case 'round':
            return (
                <RoundScreen
                    view={view}
                    nextButton={nextStep === 'startTiebreaker' ? tiebreakerChoice : nextButton}
                    onCorrect={onCorrect}
                >
                    {round && <HostRound session={session} view={view} round={round} />}
                </RoundScreen>
            );
        case 'gameResults':
            return (
                <GameResults
                    view={view}
                    winCondition={session.battle.battle.winCondition.type}
                    onCorrect={onCorrect}
                >
                    {nextStep === 'startTiebreakerGame' ? tiebreakerChoice : nextButton}
                </GameResults>
            );
        case 'battleResults':
            return (
                <BattleResults view={view}>
                    <Button look="primary" size="large" onClick={onLeave}>
                        {t('results.toMenu')}
                    </Button>
                </BattleResults>
            );
    }
}

interface HostRoundViewProps {
    session: HostSession;
    view: HostState['view'];
    round: CurrentRound;
}

function useRoundProps({ session, view, round }: HostRoundViewProps) {
    const { game, gameIndex, roundIndex, state } = round;
    return {
        game: game.game,
        roundIndex,
        players: view.players,
        assets: useBattleAssets(session.battle, gameIndex),
        hostNow: Date.now,
        state,
        act: (action: unknown) => session.gameAction(action),
    };
}

function HostRound(props: HostRoundViewProps) {
    const { module, gameIndex, roundIndex } = props.round;
    const roundProps = useRoundProps(props);
    return <module.ui.HostRound key={`${gameIndex}-${roundIndex}`} {...roundProps} />;
}

function HostBubble({ player, ...props }: HostRoundViewProps & { player: PlayerInfo }) {
    const { ui } = props.round.module;
    const roundProps = useRoundProps(props);
    return ui.HostBubble && <ui.HostBubble player={player} {...roundProps} />;
}
