import { useState } from 'react';
import { itemName } from '@/domain/items.ts';
import { formatUnitValue } from '@/domain/numbers/unitValues.ts';
import { playersLeft } from '@/domain/strikes.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { Switch } from '@/presentation/widgets/Choices.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { Notice } from '@/presentation/widgets/Notice.tsx';
import { TimerControls } from '@/presentation/widgets/TimerControls.tsx';
import {
    isOver,
    itemsLeft,
    solutionAt,
    type HigherLowerState,
    type HigherLowerView,
} from '../logic/higherLower.ts';
import type { HigherLowerRound } from '../logic/schema.ts';
import { resolveSettings } from '../logic/settings.ts';
import { EndRound, Hint, HostPanel, Status, StrikeControls, type HostProps } from './Controls.tsx';
import { SOLUTION_ICONS, useChoiceLabel } from './choices.ts';
import { HigherLowerScene } from './HigherLowerScene.tsx';
import { HostList } from './HostList.tsx';
import { useGameTexts } from './texts.ts';

type Props = HostProps<HigherLowerState> & { round: HigherLowerRound; view: HigherLowerView };

export function HigherLowerHost(props: Props) {
    const t = useGameTexts();
    return (
        <GameStage
            main={<HigherLowerScene {...props} />}
            hostButtons={<EndRound {...props} text={t('host.endRoundWithoutPoints')} />}
            side={
                <>
                    <Solution {...props} />
                    <HostPanel {...props}>
                        <Controls {...props} />
                    </HostPanel>
                </>
            }
            editControls={(player) => <StrikeControls {...props} player={player} />}
        />
    );
}

/** All items with their values. */
function Solution({ round, state }: Props) {
    const t = useGameTexts();
    const labelOf = useChoiceLabel(round);
    const { step, position } = state;
    return (
        <HostList
            label={t('host.solution')}
            head={t('higherLower.left', { count: itemsLeft(state, round) })}
            hasShortNames
            current={step === 'finished' ? null : position}
            rows={round.items.map((item, index) => {
                const solution = index === 0 ? null : solutionAt(round, index);
                return {
                    key: index,
                    name: itemName(item),
                    detail: formatUnitValue(item.value ?? 0, round),
                    mark: solution && {
                        icon: SOLUTION_ICONS[solution],
                        text: labelOf(solution),
                        isWrong: false,
                    },
                    isDone: index < position - 1 || step === 'finished',
                };
            })}
        />
    );
}

function Controls(props: Props) {
    const t = useGameTexts();
    const { game, round, state, players, act } = props;
    const names = useNames(players);
    const { step, strikes, strikeLimit, answers, drafts } = state;
    const ids = players.map(({ id }) => id);
    const left = playersLeft(strikes, ids, strikeLimit);
    const isLast = isOver(state, round, { players });
    const next = (
        <Button
            look="primary"
            size="large"
            icon={isLast ? 'check' : 'next'}
            onClick={() => act({ type: 'next' })}
        >
            {isLast ? t('higherLower.finish') : t('higherLower.next')}
        </Button>
    );
    if (step === 'revealed') {
        const wrong = state.results.at(-1)?.wrong ?? [];
        return (
            <>
                <Status>
                    {state.isSpared
                        ? t('rapid.spared')
                        : wrong.length > 0
                          ? t('rapid.wrong', { names: names(wrong) })
                          : t('rapid.allRight')}
                </Status>
                <Hint>{isLast ? t('higherLower.overHint') : t('host.strikesHint')}</Hint>
                {next}
            </>
        );
    }
    // Only after a strike of the host.
    if (isLast) {
        return (
            <>
                <Hint>{t('higherLower.overHint')}</Hint>
                {next}
            </>
        );
    }
    const missing = players.filter(
        ({ id, connected }) =>
            !connected && left.includes(id) && answers[id] === undefined && drafts[id] === undefined,
    );
    const loggedIn = left.filter((id) => answers[id] !== undefined).length;
    return (
        <>
            <Status>{t('higherLower.haveLoggedIn', { count: loggedIn, total: left.length })}</Status>
            {missing.length > 0 && (
                <Notice tone="warning">
                    {t('higherLower.disconnected', {
                        names: names(missing.map(({ id }) => id)),
                        count: missing.length,
                    })}
                </Notice>
            )}
            <ChoiceTimer key={state.position} {...props} preselected={resolveSettings(game, round).timer} />
            <Button look="primary" size="large" icon="visible" onClick={() => act({ type: 'reveal' })}>
                {t('host.reveal')}
            </Button>
        </>
    );
}

/** The timer can also log in all choices at the end. */
function ChoiceTimer({
    state: { timer },
    preselected,
    hostNow,
    act,
}: Props & { preselected: ReturnType<typeof resolveSettings<'higherLower'>>['timer'] }) {
    const t = useGameTexts();
    const [autoLogin, setAutoLogin] = useState(preselected.autoLogin);
    return (
        <TimerControls
            preselected={preselected.seconds}
            timer={timer}
            hostNow={hostNow}
            onStart={(seconds) => act({ type: 'startTimer', seconds, autoLogin })}
            onStop={() => act({ type: 'stopTimer' })}
        >
            <Switch label={t('editor.autoLogin')} checked={autoLogin} onChange={setAutoLogin} />
        </TimerControls>
    );
}
