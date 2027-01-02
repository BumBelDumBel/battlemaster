import { useState } from 'react';
import { isOut } from '@/domain/strikes.ts';
import { endOfTimer } from '@/domain/timer.ts';
import { useDraft } from '@/presentation/state/useDraft.ts';
import { useIsOver } from '@/presentation/state/useIsOver.ts';
import { useRoundKeys } from '@/presentation/state/useRoundKeys.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { Countdown } from '@/presentation/widgets/Countdown.tsx';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { PointWinners } from '@/presentation/widgets/PointWinners.tsx';
import type { Choice } from '../logic/actions.ts';
import type { HigherLowerView } from '../logic/higherLower.ts';
import type { HigherLowerRound } from '../logic/schema.ts';
import { ChoiceButtons } from './ChoiceButtons.tsx';
import { isRightChoice, useChoiceLabel } from './choices.ts';
import { HigherLowerScene } from './HigherLowerScene.tsx';
import type { PlayerProps } from './PlayerRound.tsx';
import styles from './Stage.module.css';
import { useGameTexts } from './texts.ts';

type Props = PlayerProps<HigherLowerView> & { round: HigherLowerRound };

export function HigherLowerPlayer(props: Props) {
    const { view, players } = props;
    return (
        <GameStage
            main={<HigherLowerScene {...props} />}
            center={
                view.points ? (
                    <PointWinners points={view.points} players={players} />
                ) : (
                    <ChoiceArea key={`${view.position} ${view.step}`} {...props} />
                )
            }
        />
    );
}

function ChoiceArea({ round, view, you, act, hostNow }: Props) {
    const t = useGameTexts();
    const labelOf = useChoiceLabel(round);
    const { step, position, strikes, strikeLimit, timer, isClosed, ownChoice, isLoggedIn, result } = view;
    const [draft, setDraft] = useState(ownChoice);
    const isPlayerOut = isOut(strikes, you, strikeLimit);
    // What arrives a bit later still counts, but nobody should rely on that.
    const isTimeOver = useIsOver(timer?.autoLogin ? endOfTimer(timer) : null, hostNow);
    const isOpen = step === 'choosing' && !isPlayerOut && !isLoggedIn && !isClosed;
    const canChoose = isOpen && !isTimeOver;
    const chosen = isOpen ? draft : ownChoice;
    const choose = (value: Choice, isFinal: boolean) => {
        act({ type: 'choose', item: position, value, isFinal });
    };
    // Repeats it if it got lost.
    useDraft(
        chosen,
        ownChoice,
        (value) => value !== null && choose(value, false),
        (one, other) => one === other,
    );
    const logIn = () => {
        if (canChoose && draft !== null) choose(draft, true);
    };
    useRoundKeys(['Enter'], logIn);

    const optionOf = (value: Choice) => ({
        value,
        label: labelOf(value),
        icon: value === 'higher' ? ('up' as const) : ('down' as const),
        isRight: result ? isRightChoice(value, result.solution) : undefined,
    });
    const status = view.isSpared
        ? t('rapid.spared')
        : isPlayerOut
          ? t('play.out')
          : result
            ? result.solution === 'equal'
                ? t('higherLower.equalHint')
                : null
            : isLoggedIn
              ? t('higherLower.loggedIn')
              : isClosed || isTimeOver
                ? t('higherLower.timeOver')
                : null;
    return (
        <div className={styles.center}>
            {status !== null && (
                <p className={styles.status} role="status">
                    {status}
                </p>
            )}
            <Countdown timer={timer} hostNow={hostNow} />
            <ChoiceButtons<Choice>
                up={optionOf('higher')}
                down={optionOf('lower')}
                chosen={chosen}
                disabled={!canChoose}
                onChoose={setDraft}
            />
            {canChoose && (
                <Button look="primary" size="large" icon="check" disabled={draft === null} onClick={logIn}>
                    {t('higherLower.logIn')}
                </Button>
            )}
        </div>
    );
}
