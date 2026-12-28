import type { HostSession, HostState } from '@/application/hosting/HostSession.ts';
import { useTexts } from '../i18n/texts.ts';
import { Button } from '../widgets/Button.tsx';
import { Popup } from '../widgets/Popup.tsx';
import styles from './HostDialogs.module.css';

interface HostDialogProps {
    session: HostSession;
    state: HostState;
}

/** Several players are tied for first place, and the host has to decide. */
export function TieDialog({ session, state }: HostDialogProps) {
    const t = useTexts();
    const { tie, view } = state;
    if (!tie) return null;
    const candidates = view.players.filter(({ id }) => tie.candidates.includes(id));
    return (
        <Popup
            icon="trophy"
            title={tie.scope === 'game' ? t('tie.gameTitle') : t('tie.battleTitle')}
            onCancel={() => session.cancelTie()}
            actions={
                <>
                    <Button onClick={() => session.cancelTie()}>{t('tie.back')}</Button>
                    <Button look="primary" onClick={() => session.resolveTie(tie.candidates)}>
                        {t('tie.all')}
                    </Button>
                </>
            }
        >
            <p>{t('tie.text')}</p>
            <div className={styles.candidates}>
                {candidates.map(({ id, name }) => (
                    <Button key={id} onClick={() => session.resolveTie([id])}>
                        {t('tie.winner', { name })}
                    </Button>
                ))}
            </div>
        </Popup>
    );
}

/** Someone with an unknown browser says to be a disconnected player. */
export function ClaimDialog({ session, state }: HostDialogProps) {
    const t = useTexts();
    const claim = state.claims[0];
    if (!claim) return null;
    return (
        <Popup
            icon="players"
            key={claim.id}
            title={t('battle.claimTitle', { name: claim.name })}
            actions={
                <>
                    <Button onClick={() => session.answerClaim(claim.id, false)}>
                        {t('battle.claimNo')}
                    </Button>
                    <Button look="primary" onClick={() => session.answerClaim(claim.id, true)}>
                        {t('battle.claimYes')}
                    </Button>
                </>
            }
        >
            <p>{t('battle.claimText', { name: claim.name })}</p>
        </Popup>
    );
}
