import { useId, type ComponentProps, type ReactNode } from 'react';
import { classNames } from './classNames.ts';
import styles from './Fields.module.css';
import { Icon } from './Icon.tsx';

interface FieldProps {
    label: string;
    hint?: string | undefined;
    error?: string | null | undefined;
    children(ids: { id: string; describedBy: string | undefined }): ReactNode;
}

/** Label, hint and error of any kind of input. */
export function Field({ label, hint, error, children }: FieldProps) {
    const id = useId();
    const messageId = `${id}-message`;
    const message = error ?? hint;
    return (
        <div className={`${styles.field} bm-field`}>
            <label className={`${styles.label} bm-field-label`} htmlFor={id}>
                {label}
            </label>
            {children({ id, describedBy: message ? messageId : undefined })}
            {message && (
                <p
                    id={messageId}
                    className={error ? styles.error : styles.hint}
                    role={error ? 'alert' : undefined}
                >
                    {message}
                </p>
            )}
        </div>
    );
}

type Extra = Pick<FieldProps, 'label' | 'hint' | 'error'>;

interface TextFieldProps extends Extra, Omit<ComponentProps<'input'>, 'onChange' | 'value'> {
    value: string;
    onChange(value: string): void;
}

export function TextField({ label, hint, error, value, onChange, className, ...rest }: TextFieldProps) {
    return (
        <Field label={label} hint={hint} error={error}>
            {({ id, describedBy }) => (
                <input
                    id={id}
                    className={classNames(styles.input, 'bm-input', className)}
                    type="text"
                    autoComplete="off"
                    value={value}
                    aria-describedby={describedBy}
                    aria-invalid={error ? true : undefined}
                    onChange={(event) => onChange(event.target.value)}
                    {...rest}
                />
            )}
        </Field>
    );
}

interface TextAreaProps extends Extra, Omit<ComponentProps<'textarea'>, 'onChange' | 'value'> {
    value: string;
    onChange(value: string): void;
}

export function TextArea({ label, hint, error, value, onChange, ...rest }: TextAreaProps) {
    return (
        <Field label={label} hint={hint} error={error}>
            {({ id, describedBy }) => (
                <textarea
                    id={id}
                    className={`${styles.input} bm-input`}
                    value={value}
                    aria-describedby={describedBy}
                    onChange={(event) => onChange(event.target.value)}
                    {...rest}
                />
            )}
        </Field>
    );
}

interface DropdownProps<Value extends string> extends Extra {
    value: Value;
    options: readonly { value: Value; label: string }[];
    /** Replaces the label of the chosen option as long as the list is closed. */
    shortText?: string;
    onChange(value: Value): void;
    disabled?: boolean;
}

export function Dropdown<Value extends string>({
    label,
    hint,
    error,
    value,
    options,
    shortText,
    onChange,
    disabled,
}: DropdownProps<Value>) {
    return (
        <Field label={label} hint={hint} error={error}>
            {({ id, describedBy }) => (
                <div className={styles.selectBox}>
                    <select
                        id={id}
                        className={`${styles.input} bm-input bm-dropdown`}
                        data-short={shortText !== undefined || undefined}
                        value={value}
                        disabled={disabled}
                        aria-describedby={describedBy}
                        onChange={(event) => onChange(event.target.value as Value)}
                    >
                        {options.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    {shortText !== undefined && (
                        <span className={styles.shortText} aria-hidden="true">
                            {shortText}
                        </span>
                    )}
                    <Icon name="down" className={styles.selectArrow} />
                </div>
            )}
        </Field>
    );
}

interface CheckboxProps {
    label: string;
    checked: boolean;
    onChange(checked: boolean): void;
}

export function Checkbox({ label, checked, onChange }: CheckboxProps) {
    return (
        <label className={`${styles.checkbox} bm-checkbox`}>
            <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
            {label}
        </label>
    );
}
