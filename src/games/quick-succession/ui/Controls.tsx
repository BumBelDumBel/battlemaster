import type { ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { HostRoundProps } from '@/presentation/gameModules/gameUi.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { Button, IconButton } from '@/presentation/widgets/Button.tsx';
import { EndRoundButton } from '@/presentation/widgets/EndRoundButton.tsx';
import { Notice } from '@/presentation/widgets/Notice.tsx';
import { PointWinners } from '@/presentation/widgets/PointWinners.tsx';
import type { HostAction } from '../logic/actions.ts';
import type { LiarState } from '../logic/liar.ts';
import { sumOf } from '../logic/points.ts';
import type { RapidState } from '../logic/rapid.ts';
import { isFinished, strikeOptions, type RoundState } from '../logic/round.ts';
import type { Game } from '../logic/schema.ts';
import { canPause } from '../logic/succession.ts';
import styles from './Controls.module.css';
import { useGameTexts } from './texts.ts';

export type HostProps<State extends RoundState = RoundState> = HostRoundProps<Game, State, HostAction>;

/** The box with everything that the host can do. As soon as the round is over, it says who has got points. */
export function HostPanel({ state, players, children }: HostProps & { children: ReactNode }) {
    return (
        <section className={`${styles.panel} bm-host-panel`}>
            {isFinished(state) ? (
                <PointWinners points={sumOf(state.pointChanges)} players={players} />
            ) : (
                children
            )}
        </section>
    );
}

export function Status({ children }: { children: ReactNode }) {
    return (
        <p className={styles.status} role="status">
            {children}
        </p>
    );
}

export function Hint({ children }: { children: ReactNode }) {
    return <p className={styles.hint}>{children}</p>;
}

/** A pause begins after the current question or item, and can be taken back until then. */
export function PauseButton({ state, act }: Pick<HostProps<LiarState | RapidState>, 'state' | 'act'>) {
    const t = useGameTexts();
    if (!canPause(state)) return null;
    return (
        <>
            {state.willPause && <Hint>{t('host.willPause')}</Hint>}
            <Button
                icon={state.willPause ? 'play' : 'pause'}
                onClick={() => act({ type: 'pause', isOn: !state.willPause })}
            >
                {state.willPause ? t('host.cancelPause') : t('host.pause')}
            </Button>
        </>
    );
}

/** The host decides whether to wait for someone. */
export function PausedControls({ players, act, children }: HostProps & { children?: ReactNode }) {
    const t = useGameTexts();
    const names = useNames(players);
    const missing = players.filter(({ connected }) => !connected).map(({ id }) => id);
    return (
        <>
            <Status>{t('play.paused')}</Status>
            {missing.length > 0 && (
                <Notice tone="warning">
                    {t('host.disconnected', { names: names(missing), count: missing.length })}
                </Notice>
            )}
            {children}
            <Button look="primary" size="large" icon="play" onClick={() => act({ type: 'continue' })}>
                {t('host.continue')}
            </Button>
        </>
    );
}

/** In the edit menu, next to the points. */
export function StrikeControls({ state, act, player: { id, name } }: HostProps & { player: PlayerInfo }) {
    const t = useGameTexts();
    const { canGet, canLose } = strikeOptions(state, id);
    return (
        <span className={styles.strikes}>
            <IconButton
                icon="close"
                label={t('host.giveStrikeTo', { name })}
                disabled={!canGet}
                onClick={() => act({ type: 'strike', playerId: id })}
            />
            <IconButton
                icon="undo"
                label={t('host.takeStrikeFrom', { name })}
                disabled={!canLose}
                onClick={() => act({ type: 'takeStrike', playerId: id })}
            />
        </span>
    );
}

export function EndRound({ state, act, text }: HostProps & { text: string }) {
    const t = useGameTexts();
    return (
        <EndRoundButton
            label={t('host.endRound')}
            disabled={isFinished(state)}
            title={t('host.endRoundQuestion')}
            text={text}
            confirmLabel={t('host.endRoundConfirm')}
            onEnd={() => act({ type: 'endRound' })}
        />
    );
}
