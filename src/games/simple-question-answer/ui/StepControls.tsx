import { useState } from 'react';
import { unitSymbol } from '@/domain/numbers/units.ts';
import { isLastStep, type Steps } from '@/domain/steps.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { Switch } from '@/presentation/widgets/Choices.tsx';
import { FixedField } from '@/presentation/widgets/Fields.tsx';
import { NumberField } from '@/presentation/widgets/NumberField.tsx';
import type { HostAction } from '../logic/round.ts';
import { isYear, maxDecimalsOf, type ToleranceType } from '../logic/schema.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';

interface StepControlsProps {
    steps: Steps;
    nextLabel: string;
    act(action: HostAction): void;
}

/** Lets the host start the steps, go on early, or go on only by hand. */
export function StepControls({ steps, nextLabel, act }: StepControlsProps) {
    const t = useGameTexts();
    const isLast = isLastStep(steps);
    return (
        <div className={styles.timer}>
            <Switch
                label={t('steps.auto', { count: steps.seconds })}
                checked={steps.isAuto}
                disabled={isLast}
                onChange={(isAuto) => act({ type: 'setAutoSteps', isAuto })}
            />
            <div className={styles.buttons}>
                {steps.isAuto && !steps.hasStarted && !isLast && (
                    <Button look="primary" icon="play" onClick={() => act({ type: 'startSteps' })}>
                        {t('tolerance.startGrowth')}
                    </Button>
                )}
                <Button icon="forward" disabled={isLast} onClick={() => act({ type: 'nextStep' })}>
                    {nextLabel}
                </Button>
            </div>
        </div>
    );
}

interface GuessFormProps {
    answerType: ToleranceType;
    act(action: HostAction): void;
}

/** What the player has said. Nobody else sees it before it is checked. */
export function GuessForm({ answerType, act }: GuessFormProps) {
    const t = useGameTexts();
    const [value, setValue] = useState<number | null>(null);
    const { unitType, unit } = answerType;
    const symbol = unitSymbol(unitType, unit);
    return (
        <form
            className={styles.form}
            onSubmit={(event) => {
                event.preventDefault();
                if (value !== null) act({ type: 'guess', value });
            }}
        >
            <div className={styles.estimation} data-unit={symbol ? 'fixed' : undefined}>
                <NumberField
                    label={t('host.guess')}
                    value={value}
                    maxDecimals={maxDecimalsOf(answerType)}
                    isGrouped={!isYear(answerType)}
                    autoFocus
                    onChange={setValue}
                />
                {symbol && <FixedField label={t('play.unit')} text={symbol} />}
            </div>
            <div className={styles.buttons}>
                <Button
                    look="wrong"
                    size="large"
                    icon="close"
                    title={t('host.wrongWithoutGuess')}
                    onClick={() => act({ type: 'judgeBuzz', correct: false })}
                >
                    {t('host.wrong')}
                </Button>
                <Button type="submit" look="primary" size="large" icon="check" disabled={value === null}>
                    {t('host.checkGuess')}
                </Button>
            </div>
        </form>
    );
}
