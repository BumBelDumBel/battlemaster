import { useId, type ComponentProps, type ReactNode } from 'react';
import { FIRST_DATE, isDate, LAST_DATE } from '@/domain/numbers/dates.ts';
import { useTexts } from '../i18n/texts.ts';
import { useFieldProblem } from '../state/fieldProblems.ts';
import { classNames } from './classNames.ts';
import styles from './Fields.module.css';
import { Icon } from './Icon.tsx';
import { ProblemMessages } from './ProblemArea.tsx';

export interface FieldProps {
    label: string;
    /** Only screen readers get the label. */
    hidesLabel?: boolean | undefined;
    hint?: ReactNode;
    /** Shown next to the label. */
    note?: string | undefined;
    error?: string | null | undefined;
    /** In an editor, the field shows the problems with this name. */
    name?: string | undefined;
    /** Consists of several inputs, so that a label cannot belong to one of them. */
    isGroup?: boolean;
    /** Does not grow to fill a row. */
    isCompact?: boolean;
    children(ids: {
        id: string;
        labelId: string;
        describedBy: string | undefined;
        invalid: true | undefined;
    }): ReactNode;
}

interface StableTextProps {
    /** Everything that could be shown. */
    texts: readonly string[];
    /** Null to show none of them. */
    current: string | null;
}

/** Always as large as the longest text, so that nothing moves when it changes. */
export function StableText({ texts, current }: StableTextProps) {
    return (
        <span className={styles.stableText}>
            {texts.map((text) => (
                <span key={text} data-hidden={text === current ? undefined : true}>
                    {text}
                </span>
            ))}
        </span>
    );
}

/** Label, hint and error of any kind of input. */
export function Field({
    label,
    hidesLabel,
    hint,
    note,
    error,
    name,
    isGroup = false,
    isCompact = false,
    children,
}: FieldProps) {
    const id = useId();
    const labelId = `${id}-label`;
    const messageId = `${id}-message`;
    const besideId = `${id}-beside`;
    const { problem, attributes } = useFieldProblem(name);
    const message = error ?? hint;
    const severity = error ? 'error' : problem?.severity;
    const showsProblem = problem !== null && !error;
    // Choosing something solves the problem, which must not move what was just clicked.
    const showsBeside = isGroup && !hidesLabel && (showsProblem || note !== undefined);
    const showsMessage = Boolean(message) && (!showsProblem || showsBeside);
    const showsBelow = showsMessage || showsProblem;
    const describedBy = classNames(showsBeside && besideId, showsBelow && messageId);
    const labelClass = classNames(styles.label, 'bm-field-label', hidesLabel && styles.hidden);
    return (
        <div
            className={`${styles.field} bm-field`}
            {...attributes}
            data-invalid={severity}
            data-compact={isCompact || undefined}
        >
            {isGroup ? (
                <div className={hidesLabel ? styles.hidden : styles.labelRow}>
                    <span id={labelId} className={labelClass}>
                        {label}
                    </span>
                    {showsBeside && (
                        <div id={besideId} className={styles.beside}>
                            {note !== undefined && <span className={styles.hint}>{note}</span>}
                            {showsProblem && <ProblemMessages problem={problem} />}
                        </div>
                    )}
                </div>
            ) : (
                <label id={labelId} className={labelClass} htmlFor={id}>
                    {label}
                </label>
            )}
            {children({
                id,
                labelId,
                describedBy: describedBy === '' ? undefined : describedBy,
                invalid: severity === 'error' || undefined,
            })}
            {showsProblem && !showsBeside && <ProblemMessages id={messageId} problem={problem} />}
            {showsMessage && (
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

/** For values that are edited together, but are different. */
interface Mixed {
    /** Shows that there are multiple values, instead of `value`. */
    isMixed?: boolean | undefined;
}

interface TextFieldProps extends Extra, Mixed, Omit<ComponentProps<'input'>, 'onChange' | 'value' | 'name'> {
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
    isMixed,
    onChange,
    className,
    ...rest
}: TextFieldProps) {
    const t = useTexts();
    return (
        <Field label={label} hidesLabel={hidesLabel} hint={hint} error={error} name={name}>
            {({ id, describedBy, invalid }) => (
                <input
                    id={id}
                    className={classNames(styles.input, 'bm-input', className)}
                    type="text"
                    autoComplete="off"
                    value={isMixed ? '' : value}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    onChange={(event) => onChange(event.target.value)}
                    {...rest}
                    {...(isMixed && { placeholder: t('common.multiple') })}
                />
            )}
        </Field>
    );
}

interface TextAreaProps
    extends Extra, Mixed, Omit<ComponentProps<'textarea'>, 'onChange' | 'value' | 'name'> {
    value: string;
    onChange(value: string): void;
}

export function TextArea({
    label,
    hidesLabel,
    hint,
    error,
    name,
    value,
    isMixed,
    onChange,
    ...rest
}: TextAreaProps) {
    const t = useTexts();
    return (
        <Field label={label} hidesLabel={hidesLabel} hint={hint} error={error} name={name}>
            {({ id, describedBy, invalid }) => (
                <textarea
                    id={id}
                    className={`${styles.input} bm-input`}
                    value={isMixed ? '' : value}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    onChange={(event) => onChange(event.target.value)}
                    {...rest}
                    {...(isMixed && { placeholder: t('common.multiple') })}
                />
            )}
        </Field>
    );
}

interface DropdownProps<Value extends string> extends Extra, Mixed {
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
    isMixed,
    onChange,
    disabled,
}: DropdownProps<Value>) {
    const t = useTexts();
    return (
        <Field label={label} hint={hint} error={error} name={name}>
            {({ id, describedBy, invalid }) => (
                <div className={styles.selectBox}>
                    <select
                        id={id}
                        className={`${styles.input} bm-input bm-dropdown`}
                        data-short={shortText !== undefined || undefined}
                        value={isMixed ? '' : value}
                        disabled={disabled}
                        aria-describedby={describedBy}
                        aria-invalid={invalid}
                        onChange={(event) => onChange(event.target.value as Value)}
                    >
                        {isMixed && (
                            <option value="" disabled hidden>
                                {t('common.multiple')}
                            </option>
                        )}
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

interface DateFieldProps extends Extra, Mixed {
    /** Written as `YYYY-MM-DD`. Null if there is no complete date in the field. */
    value: string | null;
    onChange(value: string | null): void;
    autoFocus?: boolean;
}

/** The selector of the browser, in which every part can also be typed. */
export function DateField({ value, isMixed, onChange, autoFocus, ...field }: DateFieldProps) {
    return (
        <Field {...field}>
            {({ id, describedBy, invalid }) => (
                <input
                    id={id}
                    className={`${styles.input} bm-input bm-date-field`}
                    type="date"
                    min={FIRST_DATE}
                    max={LAST_DATE}
                    autoFocus={autoFocus}
                    value={isMixed ? '' : (value ?? '')}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    onChange={({ target }) => onChange(isDate(target.value) ? target.value : null)}
                />
            )}
        </Field>
    );
}

/** Looks like the other fields, but the text cannot be changed. */
export function FixedField({ label, text }: { label: string; text: string }) {
    return (
        <div className={`${styles.field} bm-field`}>
            <span className={`${styles.label} bm-field-label`}>{label}</span>
            <span className={`${styles.input} ${styles.fixed} bm-input`} title={text}>
                <span>{text}</span>
            </span>
        </div>
    );
}

interface CheckboxProps extends Mixed {
    label: string;
    checked: boolean;
    onChange(checked: boolean): void;
}

export function Checkbox({ label, checked, isMixed = false, onChange }: CheckboxProps) {
    return (
        <label className={`${styles.checkbox} bm-checkbox`}>
            <input
                ref={(element) => {
                    if (element) element.indeterminate = isMixed;
                }}
                type="checkbox"
                checked={checked && !isMixed}
                onChange={(event) => onChange(event.target.checked)}
            />
            {label}
        </label>
    );
}
