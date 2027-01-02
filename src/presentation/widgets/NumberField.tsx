import {
    useLayoutEffect,
    useRef,
    useState,
    type ChangeEvent,
    type ClipboardEvent,
    type KeyboardEvent,
} from 'react';
import { editNumber, formatNumber, parseNumber, type NumberEdit } from '@/domain/numbers/numberFormat.ts';
import { useTexts } from '../i18n/texts.ts';
import { classNames } from './classNames.ts';
import { Field } from './Fields.tsx';
import { Icon } from './Icon.tsx';
import styles from './Fields.module.css';

type RefusedEdit = Extract<NumberEdit, { accepted: false }>['reason'];

interface NumberFieldProps {
    label: string;
    /** Only screen readers get the label. */
    hidesLabel?: boolean;
    hint?: string;
    /** In an editor, the field shows the problems with this name. */
    name?: string | undefined;
    /** Null if there is no finished number in the field. */
    value: number | null;
    /** Shows that there are multiple values, instead of `value`. */
    isMixed?: boolean;
    onChange(value: number | null): void;
    /** Numbers that are refused are not passed on, and are replaced when leaving the field. */
    accepts?(value: number | null): boolean;
    /** More cannot be typed. 0 for whole numbers. */
    maxDecimals?: number | undefined;
    /** Shown while a refused number is in the field. */
    refusedText?: string;
    /** Only years are written without spaces. */
    isGrouped?: boolean;
    autoFocus?: boolean;
    disabled?: boolean;
    placeholder?: string;
    /** Adds buttons, and lets the arrow keys change the number. */
    steps?: { min: number; max: number; hasInfinity?: boolean };
}

const INFINITY = '∞';
const read = (text: string) => (text === INFINITY ? Infinity : parseNumber(text));

/** A field for numbers that groups thousands automatically while typing, e.g. `1 234 567.89`. */
export function NumberField({
    label,
    hint,
    name,
    value: commonValue,
    isMixed = false,
    onChange,
    accepts = () => true,
    refusedText,
    maxDecimals,
    isGrouped = true,
    autoFocus,
    disabled,
    placeholder,
    steps,
    hidesLabel,
}: NumberFieldProps) {
    const t = useTexts();
    const show = (number: number) => (number === Infinity ? INFINITY : formatNumber(number, isGrouped));
    const value = isMixed ? null : commonValue;
    const input = useRef<HTMLInputElement>(null);
    const [text, setText] = useState(() => (value === null ? '' : show(value)));
    const [knownValue, setKnownValue] = useState(value);
    const [refused, setRefused] = useState<RefusedEdit | null>(null);
    const cursor = useRef<number | null>(null);

    // The value was changed from outside, e.g. because another round is shown.
    if (value !== knownValue) {
        setKnownValue(value);
        if (read(text) !== value) setText(value === null ? '' : show(value));
    }

    // React puts the cursor to the end when the text is different from what was typed.
    useLayoutEffect(() => {
        if (cursor.current !== null) input.current?.setSelectionRange(cursor.current, cursor.current);
        cursor.current = null;
    });

    const edit = (newText: string, newCursor: number) => {
        // A value from before the limit can have more. It has to be possible to shorten it step by step.
        const existing = text.split('.')[1]?.length ?? 0;
        const limit = maxDecimals === undefined ? undefined : Math.max(maxDecimals, existing);
        const result = editNumber(newText, newCursor, limit, isGrouped);
        if (!result.accepted) {
            setRefused(result.reason);
            // The refused character was typed in front of the cursor. As the text of the component did not
            // change, React does not touch the field, so it is reset by hand.
            const oldCursor = Math.max(0, newCursor - (newText.length - text.length));
            if (input.current) {
                input.current.value = text;
                input.current.setSelectionRange(oldCursor, oldCursor);
            }
            return;
        }
        setRefused(null);
        cursor.current = result.cursor;
        setText(result.text);
        const newValue = parseNumber(result.text);
        if (newValue !== value && accepts(newValue)) {
            setKnownValue(newValue);
            onChange(newValue);
        }
    };

    const change = ({ target }: ChangeEvent<HTMLInputElement>) => {
        const { value: typed, selectionStart } = target;
        const cursorNow = selectionStart ?? typed.length;
        // Typing a digit next to the sign replaces it.
        const position = typed.indexOf(INFINITY);
        const isBefore = position >= 0 && position < cursorNow;
        edit(typed.replace(INFINITY, ''), isBefore ? cursorNow - 1 : cursorNow);
    };

    const paste = (event: ClipboardEvent<HTMLInputElement>) => {
        event.preventDefault();
        const pasted = event.clipboardData.getData('text').replace(/\s/g, '');
        if (parseNumber(pasted) === null) return;
        const { selectionStart, selectionEnd } = event.currentTarget;
        const start = selectionStart ?? text.length;
        const end = selectionEnd ?? text.length;
        edit(text.slice(0, start) + pasted + text.slice(end), start + pasted.length);
    };

    /** Deleting a space would have no effect, so the digit behind it is deleted instead. */
    const skipSpaces = ({ key, currentTarget }: KeyboardEvent<HTMLInputElement>) => {
        const { selectionStart: start, selectionEnd: end } = currentTarget;
        if (start === null || start !== end) return;
        if (key === 'Backspace' && text[start - 1] === ' ')
            currentTarget.setSelectionRange(start - 1, start - 1);
        if (key === 'Delete' && text[start] === ' ') currentTarget.setSelectionRange(start + 1, start + 1);
    };

    const leave = () => {
        setRefused(null);
        setText(value === null ? '' : show(value));
    };

    const error = () => {
        if (refused === 'comma') return t('numberField.useDot');
        if (refused === 'decimals') return t('numberField.decimals', { count: maxDecimals ?? 0 });
        const isUntouched = isMixed && text === '';
        return isUntouched || accepts(read(text)) ? null : refusedText;
    };

    const step = (by: number) => {
        if (!steps || value === null || disabled) return;
        const { min, max, hasInfinity } = steps;
        const isBeyond = hasInfinity === true && by > 0 && value >= max;
        const next = isBeyond ? Infinity : Math.min(max, Math.max(min, value + by));
        if (next === value) return;
        setRefused(null);
        setKnownValue(next);
        setText(show(next));
        onChange(next);
    };
    // Screen readers can use the arrow keys instead, so the field stays a single element for them.
    const stepButton = (icon: 'minus' | 'plus', by: number, limit: number) => (
        <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            disabled={disabled === true || value === null || value === limit}
            onClick={() => step(by)}
        >
            <Icon name={icon} />
        </button>
    );

    return (
        <Field
            label={label}
            hidesLabel={hidesLabel}
            hint={hint}
            error={error()}
            name={name}
            isCompact={steps !== undefined}
        >
            {({ id, describedBy, invalid }) => {
                const field = (
                    <input
                        ref={input}
                        id={id}
                        className={classNames(styles.input, styles.number, 'bm-input', 'bm-number-field')}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        value={text}
                        disabled={disabled}
                        autoFocus={autoFocus}
                        placeholder={isMixed ? t('common.multiple') : placeholder}
                        aria-describedby={describedBy}
                        aria-invalid={invalid}
                        onChange={change}
                        onPaste={paste}
                        onKeyDown={(event) => {
                            const by = { ArrowUp: 1, ArrowDown: -1 }[event.key];
                            if (!steps || by === undefined) {
                                skipSpaces(event);
                                return;
                            }
                            event.preventDefault();
                            step(by);
                        }}
                        onBlur={leave}
                    />
                );
                return steps ? (
                    <div className={styles.stepper}>
                        {field}
                        {stepButton('minus', -1, steps.min)}
                        {stepButton('plus', 1, steps.hasInfinity ? Infinity : steps.max)}
                    </div>
                ) : (
                    field
                );
            }}
        </Field>
    );
}

interface IntegerFieldProps {
    label: string;
    name?: string;
    value: number;
    /** Shows that there are multiple values, instead of `value`. */
    isMixed?: boolean;
    min: number;
    max?: number;
    /** One more than the maximum is `Infinity`. */
    hasInfinity?: boolean;
    disabled?: boolean;
    onChange(value: number): void;
}

/** For whole numbers that must always have a value. */
export function IntegerField({
    label,
    name,
    value,
    isMixed,
    min,
    max,
    hasInfinity = false,
    disabled,
    onChange,
}: IntegerFieldProps) {
    const t = useTexts();
    return (
        <NumberField
            label={label}
            name={name}
            refusedText={
                max === undefined
                    ? t('numberField.wholeNumber', { min: formatNumber(min) })
                    : t('numberField.wholeNumberUpTo', { min: formatNumber(min), max: formatNumber(max) })
            }
            value={value}
            isMixed={isMixed ?? false}
            {...(disabled !== undefined && { disabled })}
            steps={{ min, max: max ?? Infinity, hasInfinity }}
            accepts={(number) =>
                (hasInfinity && number === Infinity) ||
                (number !== null && Number.isInteger(number) && number >= min && number <= (max ?? Infinity))
            }
            onChange={(number) => {
                if (number !== null) onChange(number);
            }}
        />
    );
}
