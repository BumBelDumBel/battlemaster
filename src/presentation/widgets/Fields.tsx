import { useId, type ComponentProps, type ReactNode } from 'react';
import { useFieldProblem } from '../state/fieldProblems.ts';
import { classNames } from './classNames.ts';
import styles from './Fields.module.css';
import { Icon } from './Icon.tsx';
import { ProblemMessages } from './ProblemArea.tsx';

interface FieldProps {
    label: string;
    /** Only screen readers get the label. */
    hidesLabel?: boolean | undefined;
    hint?: string | undefined;
    error?: string | null | undefined;
    /** In an editor, the field shows the problems with this name. */
    name?: string | undefined;
    children(ids: { id: string; describedBy: string | undefined; invalid: true | undefined }): ReactNode;
}

/** Label, hint and error of any kind of input. */
export function Field({ label, hidesLabel, hint, error, name, children }: FieldProps) {
    const id = useId();
    const messageId = `${id}-message`;
    const { problem, attributes } = useFieldProblem(name);
    const message = error ?? hint;
    const severity = error ? 'error' : problem?.severity;
    const showsProblem = problem !== null && !error;
    const hasMessage = Boolean(message) || problem !== null;
    return (
        <div className={`${styles.field} bm-field`} {...attributes} data-invalid={severity}>
            <label
                className={classNames(styles.label, 'bm-field-label', hidesLabel && styles.hidden)}
                htmlFor={id}
            >
                {label}
            </label>
            {children({
                id,
                describedBy: hasMessage ? messageId : undefined,
                invalid: severity === 'error' || undefined,
            })}
            {showsProblem && <ProblemMessages id={messageId} problem={problem} />}
            {message && !showsProblem && (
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

type Extra = Pick<FieldProps, 'label' | 'hidesLabel' | 'hint' | 'error' | 'name'>;

interface TextFieldProps extends Extra, Omit<ComponentProps<'input'>, 'onChange' | 'value' | 'name'> {
    value: string;
    onChange(value: string): void;
}

export function TextField({
    label,
    hidesLabel,
    hint,
    error,
    name,
    value,
    onChange,
    className,
    ...rest
}: TextFieldProps) {
    return (
        <Field label={label} hidesLabel={hidesLabel} hint={hint} error={error} name={name}>
            {({ id, describedBy, invalid }) => (
                <input
                    id={id}
                    className={classNames(styles.input, 'bm-input', className)}
                    type="text"
                    autoComplete="off"
                    value={value}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    onChange={(event) => onChange(event.target.value)}
                    {...rest}
                />
            )}
        </Field>
    );
}

interface TextAreaProps extends Extra, Omit<ComponentProps<'textarea'>, 'onChange' | 'value' | 'name'> {
    value: string;
    onChange(value: string): void;
}

export function TextArea({ label, hint, error, name, value, onChange, ...rest }: TextAreaProps) {
    return (
        <Field label={label} hint={hint} error={error} name={name}>
            {({ id, describedBy, invalid }) => (
                <textarea
                    id={id}
                    className={`${styles.input} bm-input`}
                    value={value}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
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
    name,
    value,
    options,
    shortText,
    onChange,
    disabled,
}: DropdownProps<Value>) {
    return (
        <Field label={label} hint={hint} error={error} name={name}>
            {({ id, describedBy, invalid }) => (
                <div className={styles.selectBox}>
                    <select
                        id={id}
                        className={`${styles.input} bm-input bm-dropdown`}
                        data-short={shortText !== undefined || undefined}
                        value={value}
                        disabled={disabled}
                        aria-describedby={describedBy}
                        aria-invalid={invalid}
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
