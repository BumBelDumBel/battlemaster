import type { ReactNode } from 'react';
import { Button } from '@/presentation/widgets/Button.tsx';
import { Countdown } from '@/presentation/widgets/Countdown.tsx';
import type { GivenAnswer } from '../logic/round.ts';
import type { PlayerProps } from './PlayerStage.tsx';
import { PointWinners } from '@/presentation/widgets/PointWinners.tsx';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';
import { useAnswerDraft } from './useAnswerDraft.ts';

interface PinPanelProps extends Pick<PlayerProps, 'view' | 'players' | 'hostNow' | 'act'> {
    /** Where the pin is, or null if there is none. */
    answer: GivenAnswer | null;
    /** Shown as long as there is no pin. */
    hint: string;
    /** The button for resetting the view. */
    reset: ReactNode;
}

/** Logs in a pin that is placed on a map or a picture. */
export function PinPanel({ view, players, hostNow, act, answer, hint, reset }: PinPanelProps) {
    // Next to the text, as it would cover the map otherwise.
    const countdown = <Countdown timer={view.timer} hostNow={hostNow} />;
    return (
        <div className={styles.center}>
            {view.step === 'answering' && !view.ownAnswer ? (
                <PinForm
                    countdown={countdown}
                    reset={reset}
                    hint={hint}
                    place={answer}
                    draft={view.ownDraft}
                    onDraft={(draft) => act({ type: 'draft', answer: draft })}
                    onLogIn={(given) => act({ type: 'answer', answer: given })}
                />
            ) : (
                <div className={`${styles.mapStatus} bm-own-answer`}>
                    <div role="status">
                        {view.points ? (
                            <PointWinners points={view.points} players={players} />
                        ) : (
                            <PinStatus
                                countdown={countdown}
                                hasPin={answer !== null}
                                isOpen={view.step === 'answering'}
                            />
                        )}
                    </div>
                    {reset}
                </div>
            )}
        </div>
    );
}

interface PinStatusProps {
    countdown: ReactNode;
    hasPin: boolean;
    isOpen: boolean;
}

function PinStatus({ countdown, hasPin, isOpen }: PinStatusProps) {
    const t = useGameTexts();
    return (
        <div className={styles.pinStatus}>
            <div>
                <p>{hasPin ? t('play.pinLoggedIn') : t('play.noAnswer')}</p>
                <p className={styles.hint}>{isOpen ? t('play.waitForOthers') : t('play.judging')}</p>
            </div>
            {countdown}
        </div>
    );
}

interface PinFormProps {
    countdown: ReactNode;
    reset: ReactNode;
    hint: string;
    place: GivenAnswer | null;
    /** What the host knows. */
    draft: GivenAnswer | null;
    onDraft(answer: GivenAnswer | null): void;
    onLogIn(answer: GivenAnswer): void;
}

/** Only exists as long as the pin can be changed, so that nothing is sent afterwards. */
function PinForm({ countdown, reset, hint, place, draft, onDraft, onLogIn }: PinFormProps) {
    const t = useGameTexts();
    useAnswerDraft(place, draft, onDraft);
    return (
        <form
            className={styles.form}
            onSubmit={(event) => {
                event.preventDefault();
                if (place) onLogIn(place);
            }}
        >
            <div className={styles.mapHint}>
                <p>{place ? t('play.movePin') : hint}</p>
                {countdown}
            </div>
            <div className={styles.mapActions}>
                {reset}
                <Button type="submit" look="primary" size="large" disabled={!place}>
                    {t('play.logIn')}
                </Button>
            </div>
        </form>
    );
}
