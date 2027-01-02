import { useId, type CSSProperties, type ReactNode } from 'react';
import { useTexts } from '../i18n/texts.ts';
import styles from './Choices.module.css';
import { Field, StableText, type FieldProps } from './Fields.tsx';
import { Icon, type IconName } from './Icon.tsx';

export interface Choice<Value extends string> {
    value: Value;
    label: string;
    icon?: IconName | undefined;
    /** Highlights the option instead of the usual color. */
    color?: string | undefined;
    /** Shown below all options while this one is chosen. */
    hint?: string | undefined;
    /** Makes no sense at the moment. */
    disabled?: boolean | undefined;
}

interface ChoiceFieldProps<Value extends string> extends Pick<
    FieldProps,
    'label' | 'hidesLabel' | 'hint' | 'name'
> {
    /** `segments` for a few short options, `chips` for a row of values, `tiles` for a big decision. */
    look?: 'segments' | 'chips' | 'tiles';
    /** As wide as possible, with equally wide segments. */
    isStretched?: boolean;
    /** Null if nothing is chosen yet. */
    value: Value | null;
    /** Shows that there are multiple values, instead of `value`. */
    isMixed?: boolean | undefined;
    options: readonly Choice<Value>[];
    disabled?: boolean | undefined;
    onChange(value: Value): void;
}

/** One of several options that are all visible. */
export function ChoiceField<Value extends string>({
    look = 'segments',
    isStretched = false,
    value,
    isMixed = false,
    options,
    disabled,
    hint,
    onChange,
    ...field
}: ChoiceFieldProps<Value>) {
    const t = useTexts();
    const group = useId();
    const hints = options.flatMap((option) => (option.hint === undefined ? [] : [option.hint]));
    const chosen = isMixed ? undefined : options.find((option) => option.value === value);
    return (
        <Field
            {...field}
            hint={hints.length > 0 ? <StableText texts={hints} current={chosen?.hint ?? null} /> : hint}
            note={isMixed ? t('common.multiple') : undefined}
            isGroup
            isCompact={look !== 'tiles' && !isStretched}
        >
            {({ labelId, describedBy }) => (
                <div
                    role="radiogroup"
                    className={`${styles[look]} bm-choices`}
                    data-stretched={isStretched || undefined}
                    aria-labelledby={labelId}
                    aria-describedby={describedBy}
                    aria-disabled={disabled}
                >
                    {options.map(({ value: option, label, icon, color, disabled: isOff }) => (
                        <label
                            key={option}
                            className={`${styles.option} bm-choice`}
                            style={color ? ({ '--choice-color': color } as CSSProperties) : undefined}
                        >
                            <input
                                type="radio"
                                name={group}
                                checked={!isMixed && value === option}
                                disabled={disabled === true || isOff === true}
                                onChange={() => onChange(option)}
                            />
                            {icon && <Icon name={icon} />}
                            <span>{label}</span>
                        </label>
                    ))}
                </div>
            )}
        </Field>
    );
}

interface ToggleProps {
    label: string;
    checked: boolean;
    /** Shows that there are multiple values, instead of `checked`. */
    isMixed?: boolean;
    disabled?: boolean | undefined;
    onChange(checked: boolean): void;
}

/** Everything that can be on or off is a checkbox, no matter what it looks like. */
function ToggleInput({
    isMixed = false,
    checked,
    onChange,
    ...rest
}: Omit<ToggleProps, 'label'> & { 'aria-label'?: string; 'aria-describedby'?: string | undefined }) {
    return (
        <input
            ref={(element) => {
                if (element) element.indeterminate = isMixed;
            }}
            type="checkbox"
            checked={checked && !isMixed}
            onChange={(event) => onChange(event.target.checked)}
            {...rest}
        />
    );
}

interface SwitchProps extends ToggleProps {
    hint?: string;
    /** Instead of `hint`, if it depends on the switch. */
    hints?: { on: string; off: string };
}

/** Turns a setting on or off. */
export function Switch({ label, hint: fixedHint, hints, ...toggle }: SwitchProps) {
    const hintId = useId();
    const current = toggle.isMixed ? null : hints?.[toggle.checked ? 'on' : 'off'];
    const hint = hints ? <StableText texts={[hints.on, hints.off]} current={current ?? null} /> : fixedHint;
    return (
        <div className={`${styles.switch} bm-switch`} data-disabled={toggle.disabled === true || undefined}>
            <label className={styles.switchLabel}>
                <ToggleInput {...toggle} aria-describedby={hint ? hintId : undefined} />
                <span className={styles.track} />
                {label}
            </label>
            {hint && (
                <p id={hintId} className={styles.switchHint}>
                    {hint}
                </p>
            )}
        </div>
    );
}

interface ToggleTilesProps extends Pick<FieldProps, 'label'> {
    /** Everything that `hint` could be. */
    hints: readonly string[];
    /** What the combination means, or null. */
    hint: string | null;
    options: readonly (ToggleProps & { icon: IconName })[];
}

/** Rules that can be combined. Each of them is on or off. */
export function ToggleTiles({ label, hints, hint, options }: ToggleTilesProps) {
    const t = useTexts();
    const isMixed = options.some((option) => option.isMixed);
    return (
        <Field
            label={label}
            hint={<StableText texts={hints} current={hint} />}
            note={isMixed ? t('common.multiple') : undefined}
            isGroup
        >
            {({ labelId, describedBy }) => (
                <div
                    role="group"
                    className={`${styles.tiles} bm-choices`}
                    data-toggles
                    aria-labelledby={labelId}
                    aria-describedby={describedBy}
                >
                    {options.map(({ label: name, icon, ...toggle }) => (
                        <label key={name} className={`${styles.option} bm-choice`}>
                            <ToggleInput {...toggle} />
                            <Icon name={icon} />
                            <span>{name}</span>
                            <span className={styles.mark}>
                                <Icon name="check" />
                            </span>
                        </label>
                    ))}
                </div>
            )}
        </Field>
    );
}

interface ToggleChipProps extends ToggleProps {
    /** Shown instead of the label, which stays as a tooltip. */
    text?: string;
    icon?: IconName;
}

/** One of several things that can be combined. */
export function ToggleChip({ label, text, icon, ...toggle }: ToggleChipProps) {
    return (
        <label
            className={`${styles.option} bm-choice`}
            data-chip
            title={text === undefined ? undefined : label}
        >
            <ToggleInput {...toggle} aria-label={label} />
            {icon && <Icon name={icon} />}
            <span>{text ?? label}</span>
        </label>
    );
}

/** Several chips next to each other. */
export function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div role="group" className={`${styles.chips} bm-choices`} aria-label={label}>
            {children}
        </div>
    );
}

/** Small facts that can only be read. */
export function Tags({ items }: { items: readonly string[] }) {
    return (
        <ul className={styles.tags}>
            {items.map((item) => (
                <li key={item}>{item}</li>
            ))}
        </ul>
    );
}
