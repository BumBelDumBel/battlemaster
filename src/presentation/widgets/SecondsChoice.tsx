import { TIMER_SECONDS, type TimerSeconds } from '@/domain/timer.ts';
import { useTexts } from '../i18n/texts.ts';
import { ChoiceField } from './Choices.tsx';
import styles from './SecondsChoice.module.css';

interface SecondsChoiceProps {
    label: string;
    /** All of them, if left out. */
    lengths?: readonly TimerSeconds[];
    /** For the host, who has little space. */
    isStretched?: boolean;
    value: TimerSeconds;
    isMixed?: boolean;
    onChange(value: TimerSeconds): void;
}

/** More of them do not fit into a single row. */
const MAX_PER_ROW = 6;

/** The length of a timer. */
export function SecondsChoice({
    lengths = TIMER_SECONDS,
    value,
    isStretched = false,
    onChange,
    ...rest
}: SecondsChoiceProps) {
    const t = useTexts();
    const field = (
        <ChoiceField
            {...rest}
            look={isStretched ? 'segments' : 'chips'}
            isStretched={isStretched}
            value={String(value)}
            options={lengths.map((count) => ({ value: String(count), label: t('timer.seconds', { count }) }))}
            onChange={(chosen) => {
                const seconds = lengths.find((count) => String(count) === chosen);
                if (seconds) onChange(seconds);
            }}
        />
    );
    return isStretched && lengths.length > MAX_PER_ROW ? <div className={styles.rows}>{field}</div> : field;
}
