import { useRoundKeys } from '@/presentation/state/useRoundKeys.ts';
import { Icon, type IconName } from '@/presentation/widgets/Icon.tsx';
import styles from './ChoiceButtons.module.css';

export interface ChoiceOption<Value> {
    value: Value;
    label: string;
    icon: IconName;
    /** Only after it was revealed. */
    isRight?: boolean | undefined;
}

interface ChoiceButtonsProps<Value> {
    /** Also chosen with the up arrow. */
    up: ChoiceOption<Value>;
    /** Also chosen with the down arrow. */
    down: ChoiceOption<Value>;
    chosen: Value | null;
    disabled: boolean;
    onChoose(value: Value): void;
}

/** Two large buttons between the players. Both arrow keys never scroll the page while they are visible. */
export function ChoiceButtons<Value extends string | boolean>({
    up,
    down,
    chosen,
    disabled,
    onChoose,
}: ChoiceButtonsProps<Value>) {
    const choose = (value: Value) => {
        if (!disabled) onChoose(value);
    };
    useRoundKeys(['ArrowUp', 'ArrowDown'], (key) => choose(key === 'ArrowUp' ? up.value : down.value));
    return (
        <div className={`${styles.buttons} bm-choice-buttons`}>
            {[up, down].map(({ value, label, icon, isRight }) => (
                <button
                    key={label}
                    type="button"
                    className={`${styles.button} bm-choice-button`}
                    disabled={disabled}
                    aria-pressed={chosen === value}
                    data-chosen={chosen === value || undefined}
                    data-verdict={isRight === undefined ? undefined : isRight ? 'right' : 'wrong'}
                    // Reacts faster than a click, which only happens when the button is released.
                    onPointerDown={(event) => {
                        if (event.button === 0) choose(value);
                    }}
                    // Only for keyboards and screen readers. A real click has been handled above.
                    onClick={(event) => {
                        if (event.detail === 0) choose(value);
                    }}
                >
                    <Icon name={icon} />
                    {label}
                </button>
            ))}
        </div>
    );
}
