import { useEffect, useState } from 'react';
import type { HostSession, HostState } from '@/application/hosting/HostSession.ts';
import { useTexts } from '../i18n/texts.ts';
import { Button } from '../widgets/Button.tsx';
import { Notice } from '../widgets/Notice.tsx';
import { Lobby } from './Lobby.tsx';
import styles from './Lobby.module.css';

export function HostLobby({ session, state }: { session: HostSession; state: HostState }) {
    const t = useTexts();
    const { view, joinCode, joinCodeChanged, canStart } = state;
    const { playersMin, playersMax } = session.battle.battle;

    const hint = () => {
        if (view.resumed) {
            const isSomeoneHere = view.players.some(({ connected }) => connected);
            return isSomeoneHere && !canStart ? t('lobby.waitForReady') : t('lobby.resumedHint');
        }
        if (canStart) return null;
        return view.players.length < playersMin
            ? t('lobby.needPlayers', { count: playersMin })
            : t('lobby.waitForReady');
    };

    return (
        <Lobby view={view} battle={session.battle}>
            {joinCode === null ? (
                <Notice tone="info">{t('lobby.creatingCode')}</Notice>
            ) : (
                <JoinCode code={joinCode} />
            )}
            {joinCodeChanged && <Notice tone="warning">{t('lobby.codeChanged')}</Notice>}
            {/* Nobody new can join a resumed battle. */}
            {!view.resumed && <PlayerCount count={view.players.length} min={playersMin} max={playersMax} />}
            <Button look="primary" size="large" disabled={!canStart} onClick={() => session.startBattle()}>
                {view.resumed ? t('lobby.resume') : t('lobby.start')}
            </Button>
            <p className={styles.hint}>{hint()}</p>
        </Lobby>
    );
}

function PlayerCount({ count, min, max }: { count: number; min: number; max: number }) {
    const t = useTexts();
    const status = count < min ? 'tooFew' : count >= max ? 'full' : undefined;
    return (
        <p className={`${styles.playerCount} bm-player-count`} data-status={status}>
            <strong>{t('lobby.playerCount', { count })}</strong>,{' '}
            {min === max ? t('lobby.exactCount', { max }) : t('lobby.possibleCount', { min, max })}
        </p>
    );
}

function JoinCode({ code }: { code: string }) {
    const t = useTexts();
    const [isCopied, setIsCopied] = useState(false);

    useEffect(() => {
        if (!isCopied) return;
        const timer = setTimeout(() => setIsCopied(false), 2000);
        return () => clearTimeout(timer);
    }, [isCopied]);

    const copy = () => {
        void navigator.clipboard.writeText(code).then(
            () => setIsCopied(true),
            // The code can still be selected and copied by hand.
            () => undefined,
        );
    };

    return (
        <div className={`${styles.code} bm-join-code`}>
            <span className={styles.codeLabel}>{t('lobby.joinCode')}</span>
            <output className={styles.codeValue} aria-label={t('lobby.joinCode')}>
                {code}
            </output>
            <div className={styles.codeAction}>
                <Button icon={isCopied ? 'check' : 'copy'} onClick={copy}>
                    {isCopied ? t('lobby.copied') : t('lobby.copy')}
                </Button>
            </div>
        </div>
    );
}
