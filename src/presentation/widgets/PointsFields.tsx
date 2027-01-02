import { MAX_POINTS, WRONG_EFFECTS, type BuzzerPoints } from '@/domain/battle/buzzerPoints.ts';
import { useTexts } from '../i18n/texts.ts';
import { FieldRow } from './Card.tsx';
import { ChoiceField } from './Choices.tsx';
import { common, type CommonValue } from './commonValue.ts';
import { IntegerField } from './NumberField.tsx';

interface PointsFieldProps extends CommonValue<number> {
    label: string;
    disabled?: boolean;
    onChange(value: number): void;
}

export function PointsField(props: PointsFieldProps) {
    return <IntegerField min={0} max={MAX_POINTS} {...props} />;
}

/** What a correct answer is worth can also depend on something else. */
type AnyBuzzerPoints = Omit<BuzzerPoints, 'correct'> & { correct?: number };

interface BuzzerPointsFieldsProps<Value extends AnyBuzzerPoints> {
    /** More than one if several rounds are edited together. */
    values: readonly Value[];
    onChange(change: (value: Value) => Value): void;
}

/** What someone gets for a correct answer, and what happens after a wrong one. */
export function BuzzerPointsFields<Value extends AnyBuzzerPoints>({
    values,
    onChange,
}: BuzzerPointsFieldsProps<Value>) {
    const t = useTexts();
    const effect = common(values, ({ wrongEffect }) => wrongEffect);
    return (
        <FieldRow>
            {values.every(({ correct }) => correct !== undefined) && (
                <PointsField
                    label={t('points.correct')}
                    {...common(values, ({ correct = 0 }) => correct)}
                    onChange={(correct) => onChange((value) => ({ ...value, correct }))}
                />
            )}
            <ChoiceField
                label={t('points.wrongEffect')}
                value={effect.value}
                isMixed={effect.isMixed}
                options={WRONG_EFFECTS.map((value) => ({ value, label: t(`points.wrongEffects.${value}`) }))}
                onChange={(wrongEffect) => onChange((value) => ({ ...value, wrongEffect }))}
            />
            <PointsField
                label={t('points.wrong')}
                disabled={!effect.isMixed && effect.value === 'none'}
                {...common(values, ({ wrong }) => wrong)}
                onChange={(wrong) => onChange((value) => ({ ...value, wrong }))}
            />
        </FieldRow>
    );
}
