import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { matchName, type Searchable } from '@/domain/texts/search.ts';
import { useTexts } from '../i18n/texts.ts';
import { Field, type FieldProps } from './Fields.tsx';
import fieldStyles from './Fields.module.css';
import { Icon } from './Icon.tsx';
import styles from './SearchDropdown.module.css';

export interface SearchOption extends Searchable {
    value: string;
}

interface SearchDropdownProps extends Pick<FieldProps, 'label' | 'hidesLabel' | 'hint' | 'name'> {
    /** In the order in which they are shown without a search. */
    options: readonly SearchOption[];
    selected: readonly string[];
    /** Shown if nothing is chosen. */
    placeholder?: string;
    /** Several can be chosen, but never none. Otherwise, choosing one replaces the other. */
    isMulti?: boolean;
    onChange(selected: string[]): void;
}

interface Found {
    option: SearchOption;
    label: string;
}

/** The list could be below the end of the window when it opens. */
const showCompletely = (list: HTMLElement | null) => list?.scrollIntoView({ block: 'nearest' });

/** A dropdown for long lists. Typing filters it, also by other names. */
export function SearchDropdown({
    options,
    selected,
    isMulti = false,
    placeholder = '',
    onChange,
    ...field
}: SearchDropdownProps) {
    const t = useTexts();
    const listId = useId();
    const input = useRef<HTMLInputElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [text, setText] = useState('');
    const [active, setActive] = useState(0);

    const found = useMemo<Found[]>(() => {
        if (text.trim() === '') return options.map((option) => ({ option, label: option.name }));
        return options
            .flatMap((option) => {
                const match = matchName(option, text);
                if (!match) return [];
                const label = match.alias === null ? option.name : `${option.name} (${match.alias})`;
                return [{ option, label, rank: match.rank }];
            })
            .sort((a, b) => a.rank - b.rank);
    }, [options, text]);
    const nameOf = (value: string) => options.find((option) => option.value === value)?.name ?? value;
    const optionId = (index: number) => `${listId}-${index}`;

    const goTo = (index: number) => {
        setActive(index);
        // After the list has been drawn.
        requestAnimationFrame(() =>
            document.getElementById(optionId(index))?.scrollIntoView({ block: 'nearest' }),
        );
    };
    const open = () => {
        if (isOpen) return;
        setIsOpen(true);
        goTo(
            Math.max(
                options.findIndex(({ value }) => value === selected[0]),
                0,
            ),
        );
    };
    const close = () => {
        setIsOpen(false);
        setText('');
    };
    const toggle = (value: string) => {
        if (!isMulti) {
            onChange([value]);
            close();
            return;
        }
        const others = selected.filter((other) => other !== value);
        if (others.length === selected.length) onChange([...selected, value]);
        else if (others.length > 0) onChange(others);
        if (text === '') return;
        // Ready for the next one.
        setText('');
        goTo(options.findIndex((option) => option.value === value));
    };
    const onKeyDown = (event: KeyboardEvent) => {
        const last = found.length - 1;
        switch (event.key) {
            case 'ArrowDown':
            case 'ArrowUp':
                event.preventDefault();
                if (!isOpen) open();
                else goTo(Math.min(Math.max(active + (event.key === 'ArrowDown' ? 1 : -1), 0), last));
                break;
            case 'Enter': {
                // Would send the form around it.
                event.preventDefault();
                const chosen = found[active];
                if (isOpen && chosen) toggle(chosen.option.value);
                break;
            }
            case 'Escape':
                if (!isOpen) break;
                event.stopPropagation();
                close();
                break;
            case 'Backspace':
                if (isMulti && text === '' && selected.length > 1) onChange(selected.slice(0, -1));
                break;
        }
    };

    return (
        <Field {...field}>
            {({ id, labelId, describedBy, invalid }) => (
                <div
                    className={styles.box}
                    onBlur={({ currentTarget, relatedTarget }) => {
                        if (!currentTarget.contains(relatedTarget)) close();
                    }}
                >
                    <div
                        className={`${fieldStyles.input} ${styles.input} bm-input bm-dropdown`}
                        onClick={() => {
                            input.current?.focus();
                            open();
                        }}
                    >
                        {isMulti &&
                            selected.map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    className={styles.chosen}
                                    aria-label={t('search.remove', { name: nameOf(value) })}
                                    disabled={selected.length === 1}
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        // The button disappears, but the field should not close because of that.
                                        input.current?.focus();
                                        onChange(selected.filter((other) => other !== value));
                                    }}
                                >
                                    {nameOf(value)}
                                    <Icon name="close" />
                                </button>
                            ))}
                        <input
                            ref={input}
                            id={id}
                            type="text"
                            role="combobox"
                            autoComplete="off"
                            spellCheck={false}
                            aria-expanded={isOpen}
                            aria-controls={listId}
                            aria-autocomplete="list"
                            aria-activedescendant={isOpen && found[active] ? optionId(active) : undefined}
                            aria-describedby={describedBy}
                            aria-invalid={invalid}
                            placeholder={
                                isMulti
                                    ? t('search.add')
                                    : selected[0] === undefined
                                      ? placeholder
                                      : isOpen
                                        ? nameOf(selected[0])
                                        : undefined
                            }
                            value={isOpen || isMulti ? text : nameOf(selected[0] ?? '')}
                            onChange={(event) => {
                                if (!isOpen) setIsOpen(true);
                                setText(event.target.value);
                                goTo(0);
                            }}
                            onKeyDown={onKeyDown}
                        />
                        <Icon name="down" className={fieldStyles.selectArrow} />
                    </div>
                    {isOpen && (
                        <ul
                            ref={showCompletely}
                            id={listId}
                            role="listbox"
                            className={`${styles.list} bm-dropdown-list`}
                            aria-labelledby={labelId}
                            aria-multiselectable={isMulti || undefined}
                            // The field keeps the focus.
                            onMouseDown={(event) => event.preventDefault()}
                        >
                            {found.map(({ option, label }, index) => (
                                <li
                                    key={option.value}
                                    id={optionId(index)}
                                    role="option"
                                    className={styles.option}
                                    aria-selected={selected.includes(option.value)}
                                    data-active={index === active || undefined}
                                    onMouseMove={() => setActive(index)}
                                    onClick={() => toggle(option.value)}
                                >
                                    <span>{label}</span>
                                    {selected.includes(option.value) && <Icon name="check" />}
                                </li>
                            ))}
                            {found.length === 0 && (
                                <li className={styles.nothing} role="presentation">
                                    {t('search.nothing')}
                                </li>
                            )}
                        </ul>
                    )}
                </div>
            )}
        </Field>
    );
}
