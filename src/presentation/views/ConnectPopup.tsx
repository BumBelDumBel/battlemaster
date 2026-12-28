import { useEffect, useState } from 'react';
import type { JoinError, PlayerSession } from '@/application/playing/PlayerSession.ts';
import { readJoinCode } from '@/domain/battle/joinCode.ts';
import { useTexts } from '../i18n/texts.ts';
import { useServices } from '../state/services.ts';
import { Button } from '../widgets/Button.tsx';
import { TextField } from '../widgets/Fields.tsx';
import { Notice } from '../widgets/Notice.tsx';
import { Popup } from '../widgets/Popup.tsx';
import styles from './ConnectPopup.module.css';
import { ConnectionWarning } from './ConnectionWarning.tsx';

interface ConnectPopupProps {
    username: string;
    onJoined(session: PlayerSession): void;
    onCancel(): void;
}

export function ConnectPopup({ username, onJoined, onCancel }: ConnectPopupProps) {
    const t = useTexts();
    const { join, preferences } = useServices();
    const [code, setCode] = useState(preferences.lastJoinCode ?? '');
    const [session, setSession] = useState<PlayerSession | null>(null);
    const [isWaiting, setIsWaiting] = useState(false);
    const [error, setError] = useState<JoinError | 'invalidCode' | null>(null);

    // Waits for the answer of the host.
    useEffect(() => {
        return session?.store.subscribe(({ status, view }) => {
            setIsWaiting(status.type === 'waitingForHost');
            if (status.type === 'refused') {
                setError(status.reason);
                setSession(null);
            } else if (view) {
                preferences.remember({ lastJoinCode: session.joinCode });
                onJoined(session);
            }
        });
    }, [session, onJoined, preferences]);

    const connect = () => {
        const joinCode = readJoinCode(code);
        if (joinCode === null) {
            setError('invalidCode');
            return;
        }
        setError(null);
        setSession(join({ joinCode, username, playerId: preferences.playerId }));
    };

    const cancel = () => {
        session?.leave();
        onCancel();
    };

    return (
        <Popup
            icon="players"
            title={t('join.title')}
            onCancel={cancel}
            onSubmit={connect}
            actions={
                <>
                    <Button onClick={cancel}>{t('common.cancel')}</Button>
                    <Button type="submit" look="primary" disabled={session !== null || !code.trim()}>
                        {session ? t('join.connecting') : t('join.confirm')}
                    </Button>
                </>
            }
        >
            <ConnectionWarning />
            <TextField
                label={t('join.code')}
                hint={t('join.hint')}
                className={styles.code}
                value={code}
                onChange={(value) => setCode(value.toUpperCase())}
                disabled={session !== null}
                spellCheck={false}
                autoFocus
            />
            {isWaiting && <Notice tone="info">{t('join.waitingForHost')}</Notice>}
            {error && (
                <Notice tone="error">
                    {error === 'invalidCode' ? t('join.invalidCode') : t(`join.errors.${error}`)}
                </Notice>
            )}
        </Popup>
    );
}
