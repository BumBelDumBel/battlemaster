import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fromHsv, normalizeColor, toHsv, type Hsv } from '@/domain/numbers/colors.ts';
import { useTexts } from '../i18n/texts.ts';
import styles from './ColorField.module.css';
import { TextField } from './Fields.tsx';

/** A small field with a color, e.g. next to its code. */
export function ColorSwatch({ color }: { color: string }) {
    return (
        <span
            className={`${styles.swatch} bm-color-swatch`}
            style={{ background: color }}
            aria-hidden="true"
        />
    );
}

/** Says nothing about the solution. */
const NEUTRAL = '#808080';
const STEP = 0.02;

const limit = (value: number) => Math.min(1, Math.max(0, value));

interface ColorFieldProps {
    label: string;
    name?: string;
    /** Null as long as nothing was chosen. */
    value: string | null;
    /** Shows that there are multiple values, instead of `value`. */
    isMixed?: boolean;
    onChange(value: string | null): void;
}

/** Hue, saturation and brightness can be chosen with the mouse or arrow keys, or the code can be typed. */
export function ColorField({ label, name, value: commonValue, isMixed = false, onChange }: ColorFieldProps) {
    const t = useTexts();
    const value = isMixed ? null : commonValue;
    const [hsv, setHsv] = useState(() => toHsv(value ?? NEUTRAL));
    const [text, setText] = useState(value ?? '');
    const [knownValue, setKnownValue] = useState(value);

    // The value was changed from outside, e.g. because another round is shown.
    if (value !== knownValue) {
        setKnownValue(value);
        setText(value ?? '');
        setHsv(toHsv(value ?? NEUTRAL));
    }

    const set = (color: string | null) => {
        setKnownValue(color);
        if (color !== value) onChange(color);
    };
    const choose = (changes: Partial<Hsv>) => {
        const next = { ...hsv, ...changes };
        const color = fromHsv(next);
        setHsv(next);
        setText(color);
        set(color);
    };
    const type = (typed: string) => {
        setText(typed);
        const color = normalizeColor(typed);
        if (color) setHsv(toHsv(color));
        set(color);
    };

    const point = ({ currentTarget, clientX, clientY, buttons }: PointerEvent<HTMLElement>) => {
        if (buttons !== 1) return;
        const { left, top, width, height } = currentTarget.getBoundingClientRect();
        choose({
            saturation: limit((clientX - left) / width),
            brightness: limit(1 - (clientY - top) / height),
        });
    };
    const move = (event: KeyboardEvent) => {
        const { saturation, brightness } = hsv;
        const changes = {
            ArrowLeft: { saturation: limit(saturation - STEP) },
            ArrowRight: { saturation: limit(saturation + STEP) },
            ArrowUp: { brightness: limit(brightness + STEP) },
            ArrowDown: { brightness: limit(brightness - STEP) },
        }[event.key];
        if (!changes) return;
        event.preventDefault();
        choose(changes);
    };

    const color = fromHsv(hsv);
    return (
        <div className={`${styles.field} bm-color-field`}>
            <div
                className={styles.area}
                style={{ '--hue': hsv.hue } as object}
                role="slider"
                tabIndex={0}
                aria-label={t('colorField.area')}
                aria-valuenow={Math.round(hsv.brightness * 100)}
                aria-valuetext={color}
                onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    point(event);
                }}
                onPointerMove={point}
                onKeyDown={move}
            >
                <span
                    className={styles.handle}
                    style={{
                        left: `${hsv.saturation * 100}%`,
                        top: `${(1 - hsv.brightness) * 100}%`,
                        background: color,
                    }}
                />
            </div>
            <input
                className={styles.hue}
                type="range"
                min={0}
                max={359}
                value={Math.round(hsv.hue)}
                aria-label={t('colorField.hue')}
                onChange={({ target }) => choose({ hue: Number(target.value) })}
            />
            <div className={styles.code}>
                <span
                    className={`${styles.preview} bm-color-preview`}
                    style={{ background: color }}
                    data-empty={value === null || undefined}
                    aria-hidden="true"
                />
                <TextField
                    label={label}
                    name={name}
                    placeholder="#1A2B3C"
                    maxLength={7}
                    value={text}
                    isMixed={isMixed && text === ''}
                    onChange={type}
                    onBlur={() => setText(value ?? '')}
                />
            </div>
        </div>
    );
}
