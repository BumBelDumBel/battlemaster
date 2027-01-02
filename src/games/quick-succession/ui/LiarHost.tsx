import { itemName } from '@/domain/items.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { PointWinners } from '@/presentation/widgets/PointWinners.tsx';
import { TimeBar } from '@/presentation/widgets/TimeBar.tsx';
import { buzzOf, isLiarAt, type LiarState, type LiarView } from '../logic/liar.ts';
import type { LiarRound } from '../logic/schema.ts';
import { resolveSettings } from '../logic/settings.ts';
import {
    EndRound,
    Hint,
    HostPanel,
    PauseButton,
    PausedControls,
    Status,
    type HostProps,
} from './Controls.tsx';
import styles from './Controls.module.css';
import { HostList } from './HostList.tsx';
import { LiarScene } from './LiarScene.tsx';
import { useGameTexts } from './texts.ts';

type Props = HostProps<LiarState> & { round: LiarRound; view: LiarView };

export function LiarHost(props: Props) {
    const t = useGameTexts();
    const { round, view, players, assets, hostNow } = props;
    return (
        <GameStage
            main={<LiarScene round={round} view={view} players={players} assets={assets} hostNow={hostNow} />}
            hostButtons={<EndRound {...props} text={t('liar.endRoundText')} />}
            side={
                <>
                    <Solution {...props} />
                    <HostPanel {...props}>
                        <Controls {...props} />
                    </HostPanel>
                </>
            }
        />
    );
}

/** Only the host sees how many items there are, and which of them are liars. */
function Solution({ round, state, players }: Props) {
    const t = useGameTexts();
    const names = useNames(players);
    const { step, position, shownCount } = state;
    const liars = round.items.filter(({ liar }) => liar === true).length;
    const isOver = step === 'over' || step === 'finished';
    return (
        <HostList
            label={t('host.solution')}
            head={t('liar.summary', { count: liars, total: round.items.length })}
            current={isOver ? null : position}
            rows={round.items.map((item, index) => {
                const playerId = buzzOf({ buzzes: state.buzzes, position: index });
                return {
                    key: index,
                    name: itemName(item),
                    detail: playerId === null ? undefined : names([playerId]),
                    mark: isLiarAt(round, index)
                        ? { icon: 'mask', text: t('liar.liar'), isWrong: true }
                        : { icon: 'check', text: t('liar.fits'), isWrong: false },
                    isDone: index < shownCount && (index !== position || isOver),
                };
            })}
        />
    );
}

function Controls(props: Props) {
    const t = useGameTexts();
    const { game, round, state, players, act, hostNow } = props;
    const names = useNames(players);
    const { step, position, until, remaining } = state;
    const { seconds } = resolveSettings(game, round);
    const wasLiar = isLiarAt(round, position);
    const playerId = buzzOf(state);
    const verdict = (
        <p className={styles.verdict} data-right={wasLiar || undefined}>
            <Icon name={wasLiar ? 'mask' : 'close'} />
            {wasLiar ? t('liar.buzzWasRight') : t('liar.buzzWasWrong')}
        </p>
    );
    switch (step) {
        case 'ready':
            return (
                <>
                    <Hint>{t('liar.readyHint')}</Hint>
                    <Button look="primary" size="large" icon="play" onClick={() => act({ type: 'start' })}>
                        {t('host.start')}
                    </Button>
                </>
            );
        case 'countdown':
            return <PauseButton {...props} />;
        case 'item':
        case 'rest':
            return (
                <>
                    <Status>
                        {t('liar.itemNumber', { number: position + 1, count: round.items.length })}
                    </Status>
                    <TimeBar until={until} seconds={seconds} hostNow={hostNow} />
                    <PauseButton {...props} />
                </>
            );
        case 'buzzed':
            return (
                <>
                    <Status>{t('liar.hasBuzzed', { names: names([playerId ?? '']) })}</Status>
                    {verdict}
                    <TimeBar until={null} remaining={remaining} seconds={seconds} hostNow={hostNow} />
                    <Button look="primary" size="large" onClick={() => act({ type: 'reveal' })}>
                        {t('host.reveal')}
                    </Button>
                    <PauseButton {...props} />
                </>
            );
        case 'revealed':
            return (
                <>
                    {verdict}
                    <PointWinners points={state.gained ?? {}} players={players} />
                    <Button look="primary" size="large" icon="play" onClick={() => act({ type: 'continue' })}>
                        {t('host.continue')}
                    </Button>
                    <PauseButton {...props} />
                </>
            );
        case 'paused':
            return <PausedControls {...props} />;
        case 'over':
            return (
                <>
                    <Status>{t('liar.over')}</Status>
                    <Hint>{t('liar.overHint')}</Hint>
                    <Button look="primary" size="large" icon="list" onClick={() => act({ type: 'finish' })}>
                        {t('liar.showList')}
                    </Button>
                </>
            );
        case 'finished':
            return null;
    }
}
