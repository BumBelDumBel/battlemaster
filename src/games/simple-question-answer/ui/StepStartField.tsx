import { ChoiceField } from '@/presentation/widgets/Choices.tsx';
import { STEP_STARTS } from '../logic/schema.ts';
import type { CommonValue } from './common.ts';
import { useGameTexts } from './texts.ts';

type StepStart = (typeof STEP_STARTS)[number];

interface StepStartFieldProps extends CommonValue<StepStart> {
    label: string;
    onChange(start: StepStart): void;
}

/** When the time for the first step starts. */
export function StepStartField({ label, value, isMixed, onChange }: StepStartFieldProps) {
    const t = useGameTexts();
    return (
        <ChoiceField
            label={label}
            value={value}
            isMixed={isMixed}
            options={STEP_STARTS.map((start) => ({
                value: start,
                label: t(`steps.starts.${start}`),
                hint: t(`steps.startHints.${start}`),
            }))}
            onChange={onChange}
        />
    );
}
