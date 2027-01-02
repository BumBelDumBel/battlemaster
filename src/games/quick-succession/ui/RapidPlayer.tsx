import { useState } from 'react';
import { isOut } from '@/domain/strikes.ts';
import { useIsOver } from '@/presentation/state/useIsOver.ts';
import { GameStage } from '@/presentation/widgets/GameStage.tsx';
import { PointWinners } from '@/presentation/widgets/PointWinners.tsx';
import { TimeBar } from '@/presentation/widgets/TimeBar.tsx';
import type { RapidView } from '../logic/rapid.ts';
import type { RapidRound } from '../logic/schema.ts';
import { resolveSettings } from '../logic/settings.ts';
import { ChoiceButtons } from './ChoiceButtons.tsx';
import type { PlayerProps } from './PlayerRound.tsx';
import { RapidScene } from './RapidScene.tsx';
import styles from './Stage.module.css';
import { useGameTexts } from './texts.ts';

type Props = PlayerProps<RapidView> & { round: RapidRound };

export function RapidPlayer(props: Props) {
    const { view, players } = props;
    return (
        <GameStage
            main={<RapidScene {...props} />}
            center={
                view.points ? (
                    <PointWinners points={view.points} players={players} />
                ) : (
                    <AnswerArea {...props} />
                )
            }
        />
    );
}

function AnswerArea({ game, round, view, you, act, hostNow }: Props) {
    const t = useGameTexts();
    const { step, position, until, strikes, strikeLimit, ownAnswer, result, isSpared } = view;
    const { seconds, answering } = resolveSettings(game, round);
    // Does not wait for the host, as everything has to be fast.
    const [chosen, setChosen] = useState<{ question: number; value: boolean } | null>(null);
    const ownChoice = step === 'item' && chosen?.question === position ? chosen.value : ownAnswer;
    // What arrives a bit later still counts, but nobody should rely on that.
    const isOver = useIsOver(until, hostNow);
    const isPlayerOut = isOut(strikes, you, strikeLimit);
    const isLocked = answering === 'immediately' && ownChoice !== null;
    const choose = (value: boolean) => {
        setChosen({ question: position, value });
        act({ type: 'answer', question: position, value });
    };
    const status = isSpared ? t('rapid.spared') : isPlayerOut ? t('play.out') : null;
    return (
        <div className={styles.center}>
            {status !== null && (
                <p className={styles.status} role="status">
                    {status}
                </p>
            )}
            <TimeBar until={step === 'item' ? until : null} seconds={seconds} hostNow={hostNow} />
            <ChoiceButtons
                up={{ value: true, label: t('rapid.true'), icon: 'check', isRight: result?.solution }}
                down={{
                    value: false,
                    label: t('rapid.false'),
                    icon: 'close',
                    isRight: result ? !result.solution : undefined,
                }}
                chosen={ownChoice}
                disabled={step !== 'item' || isOver || isPlayerOut || isLocked}
                onChoose={choose}
            />
        </div>
    );
}
