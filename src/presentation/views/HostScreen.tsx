import { useMemo, useState } from 'react';
import { useStore } from 'zustand';
import type { HostSession, HostState } from '@/application/hosting/HostSession.ts';
import { useTexts } from '../i18n/texts.ts';
import { useGameModule, useServices } from '../state/services.ts';
import { useBattleAssets } from '../state/useBattleAssets.ts';
import { Button } from '../widgets/Button.tsx';
import { Notice } from '../widgets/Notice.tsx';
import type { HostControls } from '../widgets/PlayerTile.tsx';
import { ConfirmDialog } from '../widgets/Popup.tsx';
import { BattleScreen } from './BattleScreen.tsx';
import { GameAnnouncement } from './GameAnnouncement.tsx';
import { BattleResults, GameResults } from './GameResults.tsx';
import { ClaimDialog, TieDialog } from './HostDialogs.tsx';
import { HostLobby } from './HostLobby.tsx';
import { RoundScreen } from './RoundScreen.tsx';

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
    const { view } = state;
    const isLobby = view.phase === 'lobby';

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
                notices={<HostNotices state={state} />}
            >
                <HostPhase session={session} state={state} onLeave={leave} />
            </BattleScreen>
            <TieDialog session={session} state={state} />
            <ClaimDialog session={session} state={state} />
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

function HostNotices({ state }: { state: HostState }) {
    const t = useTexts();
    const { joinCode, reachable, saveStatus, view } = state;
    const hasFile = saveStatus.file === 'saved';
    const hasBackup = saveStatus.backup === 'saved';
    return (
        <>
            {joinCode !== null && !reachable && view.phase !== 'battleResults' && (
                <Notice tone="warning">{t('battle.unreachable')}</Notice>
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
    onLeave(): void;
}

function HostPhase({ session, state, onLeave }: HostPhaseProps) {
    const t = useTexts();
    const { view, nextStep, pings } = state;
    const host: HostControls = useMemo(
        () => ({
            pings,
            onCorrect: (kind, playerId, change) => session.correctPoints(kind, playerId, change),
        }),
        [pings, session],
    );
    const nextButton = nextStep !== null && (
        <Button look="primary" size="large" onClick={() => session.moveOn()}>
            {t(`battle.${nextStep}`)}
        </Button>
    );

    switch (view.phase) {
        case 'lobby':
            return <HostLobby session={session} state={state} />;
        case 'announcement':
            return <GameAnnouncement number={(view.game?.index ?? 0) + 1} name={view.game?.name ?? ''} />;
        case 'round':
            return <HostRound session={session} state={state} host={host} nextButton={nextButton} />;
        case 'gameResults':
            return (
                <GameResults
                    view={view}
                    winCondition={session.battle.battle.winCondition.type}
                    onCorrect={host.onCorrect}
                >
                    {nextButton}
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
    state: HostState;
    host: HostControls;
    nextButton: React.ReactNode;
}

function HostRound({ session, state, host, nextButton }: HostRoundViewProps) {
    const { view, round } = state;
    const gameIndex = view.game?.index ?? 0;
    const roundIndex = view.game?.roundIndex ?? 0;
    const game = session.battle.games[gameIndex];
    const module = useGameModule(game?.logic.type);
    const assets = useBattleAssets(session.battle, gameIndex);
    const hasRound = game && module && round !== null;
    return (
        <RoundScreen
            view={view}
            marks={hasRound ? module.ui.marksForHost(round) : {}}
            host={host}
            nextButton={nextButton}
        >
            {hasRound ? (
                <module.ui.HostRound
                    key={`${gameIndex}-${roundIndex}`}
                    game={game.game}
                    roundIndex={roundIndex}
                    players={view.players}
                    assets={assets}
                    hostNow={Date.now}
                    state={round}
                    act={(action) => session.gameAction(action)}
                />
            ) : null}
        </RoundScreen>
    );
}
