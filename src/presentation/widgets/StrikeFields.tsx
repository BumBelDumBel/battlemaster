import { NOTHING_LEFT, STRIKE_COUNTS, type NothingLeft, type StrikeCount } from '@/domain/strikes.ts';
import { useTexts } from '../i18n/texts.ts';
import { ChoiceField } from './Choices.tsx';
import type { CommonValue } from './commonValue.ts';

interface StrikeCountFieldProps extends CommonValue<StrikeCount> {
    onChange(value: StrikeCount): void;
}

/** With how many strikes a player is out. */
export function StrikeCountField({ value, isMixed, onChange }: StrikeCountFieldProps) {
    const t = useTexts();
    return (
        <ChoiceField
            label={t('strikes.limit')}
            value={String(value)}
            isMixed={isMixed}
            options={STRIKE_COUNTS.map((count) => ({ value: String(count), label: String(count) }))}
            onChange={(chosen) => {
                const count = STRIKE_COUNTS.find((option) => String(option) === chosen);
                if (count) onChange(count);
            }}
        />
    );
}

interface NothingLeftFieldProps extends CommonValue<NothingLeft> {
    /** With a single strike, everyone who is left has the same number. */
    hasOneStrike: boolean;
    onChange(value: NothingLeft): void;
}

/** Who gets the points if several players are still in at the end. */
export function NothingLeftField({ value, isMixed, hasOneStrike, onChange }: NothingLeftFieldProps) {
    const t = useTexts();
    return (
        <ChoiceField
            label={t('strikes.nothingLeft')}
            value={value}
            isMixed={isMixed}
            options={NOTHING_LEFT.map((option) => ({
                value: option,
                label: t(`strikes.nothingLeftOptions.${option}`),
                hint: t(`strikes.nothingLeftHints.${option}`),
                disabled: hasOneStrike && option === 'fewestStrikes',
            }))}
            onChange={onChange}
        />
    );
}
