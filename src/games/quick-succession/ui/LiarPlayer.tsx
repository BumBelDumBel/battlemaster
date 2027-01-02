import { useIsOver } from '@/presentation/state/useIsOver.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { Buzzer } from '@/presentation/widgets/Buzzer.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { PointWinners } from '@/presentation/widgets/PointWinners.tsx';
import { TimeBar } from '@/presentation/widgets/TimeBar.tsx';
import type { LiarView } from '../logic/liar.ts';
import type { LiarRound } from '../logic/schema.ts';
import { resolveSettings } from '../logic/settings.ts';
import { LiarScene } from './LiarScene.tsx';
import type { PlayerProps } from './PlayerRound.tsx';
import styles from './Stage.module.css';
import { useGameTexts } from './texts.ts';

type Props = PlayerProps<LiarView> & { round: LiarRound };

export function LiarPlayer(props: Props) {
    const { round, view, players, assets, hostNow } = props;
    return (
        <GameStage
            main={<LiarScene round={round} view={view} players={players} assets={assets} hostNow={hostNow} />}
            center={
                view.points ? (
                    <PointWinners points={view.points} players={players} />
                ) : (
                    <BuzzerArea {...props} />
                )
            }
        />
    );
}

function BuzzerArea({ game, round, view, you, players, act, hostNow }: Props) {
    const t = useGameTexts();
    const names = useNames(players);
    const { step, position, until, remaining, buzzedBy, gained } = view;
    // What arrives a bit later still counts, but nobody should rely on that.
    const isOver = useIsOver(until, hostNow);
    const hasTime = step === 'item' || step === 'rest';
    return (
        <div className={styles.center}>
            {step === 'revealed' && <PointWinners points={gained ?? {}} players={players} />}
            {step === 'buzzed' && buzzedBy !== null && (
                <p className={styles.status} role="status">
                    {t('liar.hasBuzzed', { names: names([buzzedBy]) })}
                </p>
            )}
            <TimeBar
                until={hasTime ? until : null}
                remaining={hasTime ? null : remaining}
                seconds={resolveSettings(game, round).seconds}
                hostNow={hostNow}
            />
            <Buzzer
                label={t('liar.buzz')}
                opening={position}
                disabled={step !== 'item' || isOver}
                isFirst={step === 'buzzed' && buzzedBy === you}
                onBuzz={() => act({ type: 'buzz', item: position })}
            />
        </div>
    );
}
