import { ChoiceField } from '@/presentation/widgets/Choices.tsx';
import { BUZZ_AGAIN, type BuzzAgain } from '../logic/schema.ts';
import type { CommonValue } from '@/presentation/widgets/commonValue.ts';
import { useGameTexts } from './texts.ts';

interface BuzzAgainFieldProps extends CommonValue<BuzzAgain> {
    onChange(value: BuzzAgain): void;
}

/** What happens after a wrong answer in a round that goes on step by step. */
export function BuzzAgainField(props: BuzzAgainFieldProps) {
    const t = useGameTexts();
    return (
        <ChoiceField
            {...props}
            label={t('steps.buzzAgain')}
            options={BUZZ_AGAIN.map((value) => ({
                value,
                label: t(`steps.buzzAgains.${value}`),
                hint: t(`steps.buzzAgainHints.${value}`),
            }))}
        />
    );
}
