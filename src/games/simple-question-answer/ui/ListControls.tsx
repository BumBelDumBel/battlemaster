import { useState } from 'react';
import type { TimerSeconds } from '@/domain/timer.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { entriesOf, unknownTexts } from '../logic/lists.ts';
import { needsVerdicts, roundOf, type HostAction, type RoundState } from '../logic/round.ts';
import type { Game } from '../logic/schema.ts';
import styles from './Round.module.css';
import { useTexts } from '@/presentation/i18n/texts.ts';
import { SecondsChoice } from '@/presentation/widgets/SecondsChoice.tsx';
import { useGameTexts } from './texts.ts';

interface StartControlsProps {
    /** What is preselected. */
    seconds: TimerSeconds;
    act(action: HostAction): void;
}

/** Lets everyone answer as soon as the question is explained. */
export function StartControls({ seconds: preselected, act }: StartControlsProps) {
    const t = useGameTexts();
    const app = useTexts();
    const [seconds, setSeconds] = useState(preselected);
    return (
        <div className={styles.timer}>
            <p className={styles.hint}>{t('list.lockedHint')}</p>
            <SecondsChoice isStretched label={app('timer.length')} value={seconds} onChange={setSeconds} />
            <Button
                look="primary"
                size="large"
                icon="clock"
                onClick={() => act({ type: 'startTimer', seconds, autoLogin: true })}
            >
                {t('list.start')}
            </Button>
        </div>
    );
}

interface ListControlsProps {
    game: Game;
    roundIndex: number;
    state: RoundState;
    act(action: HostAction): void;
}

/** First the unknown answers are judged, and then the players are revealed. */
export function ListControls({ game, roundIndex, state, act }: ListControlsProps) {
    const t = useGameTexts();
    const { answers, shown, verdicts } = state;
    const isBlocked = needsVerdicts(state, { game, roundIndex });
    const open = unknownTexts(entriesOf(roundOf({ game, roundIndex }).answer), answers).filter(
        ({ key }) => verdicts[key] === undefined,
    ).length;
    const areAllShown = shown.length === Object.keys(answers).length;
    return (
        <>
            {open > 0 && (
                <p className={styles.hint}>
                    {t(isBlocked ? 'list.judgeFirst' : 'list.judge', { count: open })}
                </p>
            )}
            {!isBlocked && <p className={styles.hint}>{t('list.revealHint')}</p>}
            {!areAllShown && (
                <Button disabled={isBlocked} onClick={() => act({ type: 'showAnswers' })}>
                    {t('list.revealPlayers')}
                </Button>
            )}
            <Button
                look={areAllShown ? 'primary' : 'normal'}
                size="large"
                disabled={isBlocked}
                onClick={() => act({ type: 'showSolution' })}
            >
                {t('host.showSolution')}
            </Button>
        </>
    );
}
