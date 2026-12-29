import type { ReactNode } from 'react';
import {
    DIRECTIONS,
    EFFECT_TYPES,
    MAX_EFFECT_SECONDS,
    MAX_EFFECTS,
    NEW_EFFECTS,
    PIECES,
    SHAPES,
    SPEEDS,
    STRIPS,
    type Effect,
} from '@/domain/media/effects.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { useTexts } from '../../i18n/texts.ts';
import { Button, IconButton } from '../Button.tsx';
import { Dropdown } from '../Fields.tsx';
import { NumberField } from '../NumberField.tsx';
import { useDragOrder } from '../useDragOrder.ts';
import styles from './EffectsEditor.module.css';
import { useEffectNames } from './useEffectNames.ts';

interface EffectsEditorProps {
    effects: readonly Effect[];
    onChange(effects: Effect[]): void;
    /** The preview, next to the list. */
    children: ReactNode;
}

/** A list of effects, which are applied in this order. */
export function EffectsEditor({ effects, onChange, children }: EffectsEditorProps) {
    const t = useTexts();
    const { nameOf } = useEffectNames();
    const change = (index: number, effect: Effect) => onChange(effects.with(index, effect));
    const order = useDragOrder((from, to) => {
        const moved = effects[from];
        if (moved) onChange(effects.toSpliced(from, 1).toSpliced(to, 0, moved));
    }, effects.length);
    return (
        <div className={styles.editor}>
            <div className={styles.effects}>
                {effects.length === 0 && <p className={styles.empty}>{t('effects.empty')}</p>}
                <ol className={styles.list} aria-label={t('effects.title')} {...order.listProps}>
                    {effects.map((effect, index) => (
                        <li
                            key={index}
                            className={styles.effect}
                            aria-label={nameOf(effect.type)}
                            {...order.itemProps(index)}
                        >
                            <span
                                className={styles.handle}
                                aria-label={t('effects.move', { name: nameOf(effect.type) })}
                                title={t('effects.moveHint')}
                                {...order.handleProps(index)}
                            >
                                {index + 1}
                            </span>
                            <div className={styles.kind}>
                                <Dropdown
                                    label={t('effects.effect')}
                                    value={effect.type}
                                    options={EFFECT_TYPES.map((value) => ({ value, label: nameOf(value) }))}
                                    onChange={(type) => {
                                        const { offset, length, strength } = effect;
                                        change(index, { ...NEW_EFFECTS[type], offset, length, strength });
                                    }}
                                />
                                <OptionField effect={effect} onChange={(changed) => change(index, changed)} />
                            </div>
                            <IconButton
                                icon="delete"
                                label={t('effects.remove', { name: nameOf(effect.type) })}
                                onClick={() => onChange(effects.toSpliced(index, 1))}
                            />
                            <div className={styles.numbers}>
                                <RangeField
                                    label={t('effects.offset')}
                                    min={0}
                                    max={MAX_EFFECT_SECONDS}
                                    decimals={1}
                                    value={effect.offset}
                                    onChange={(offset) => change(index, { ...effect, offset })}
                                />
                                <RangeField
                                    label={t('effects.length')}
                                    min={0.1}
                                    max={MAX_EFFECT_SECONDS}
                                    decimals={1}
                                    value={effect.length}
                                    onChange={(length) => change(index, { ...effect, length })}
                                />
                                <RangeField
                                    label={t('effects.strength')}
                                    min={1}
                                    max={100}
                                    decimals={0}
                                    value={effect.strength}
                                    onChange={(strength) => change(index, { ...effect, strength })}
                                />
                            </div>
                        </li>
                    ))}
                </ol>
                <Button
                    icon="plus"
                    disabled={effects.length >= MAX_EFFECTS}
                    onClick={() => {
                        const used = effects.map(({ type }) => type);
                        const type = EFFECT_TYPES.find((other) => !used.includes(other)) ?? 'pixelate';
                        onChange([...effects, NEW_EFFECTS[type]]);
                    }}
                >
                    {t('effects.add')}
                </Button>
            </div>
            {effects.length > 0 && children}
        </div>
    );
}

interface RangeFieldProps {
    label: string;
    value: number;
    min: number;
    max: number;
    decimals: number;
    onChange(value: number): void;
}

function RangeField({ label, value, min, max, decimals, onChange }: RangeFieldProps) {
    const t = useTexts();
    return (
        <NumberField
            label={label}
            value={value}
            maxDecimals={decimals}
            refusedText={t('effects.range', { min: formatNumber(min), max: formatNumber(max) })}
            accepts={(number) => number !== null && number >= min && number <= max}
            onChange={(number) => {
                if (number !== null) onChange(number);
            }}
        />
    );
}

/** The additional setting that some effects have. */
function OptionField({ effect, onChange }: { effect: Effect; onChange(effect: Effect): void }) {
    const t = useTexts();
    switch (effect.type) {
        case 'puzzle':
            return (
                <Dropdown
                    label={t('effects.pieces')}
                    value={effect.pieces}
                    options={PIECES.map((value) => ({ value, label: t(`effects.pieceSizes.${value}`) }))}
                    onChange={(pieces) => onChange({ ...effect, pieces })}
                />
            );
        case 'flashlight':
            return (
                <Dropdown
                    label={t('effects.speed')}
                    value={effect.speed}
                    options={SPEEDS.map((value) => ({ value, label: t(`effects.speeds.${value}`) }))}
                    onChange={(speed) => onChange({ ...effect, speed })}
                />
            );
        case 'deform':
            return (
                <Dropdown
                    label={t('effects.shape')}
                    value={effect.shape}
                    options={SHAPES.map((value) => ({ value, label: t(`effects.shapes.${value}`) }))}
                    onChange={(shape) => onChange({ ...effect, shape })}
                />
            );
        case 'rotate':
            return (
                <Dropdown
                    label={t('effects.direction')}
                    value={effect.direction}
                    options={DIRECTIONS.map((value) => ({ value, label: t(`effects.directions.${value}`) }))}
                    onChange={(direction) => onChange({ ...effect, direction })}
                />
            );
        case 'shredder':
            return (
                <Dropdown
                    label={t('effects.strips')}
                    value={String(effect.strips)}
                    options={STRIPS.map((value) => ({ value: String(value), label: String(value) }))}
                    onChange={(chosen) =>
                        onChange({
                            ...effect,
                            strips: STRIPS.find((value) => String(value) === chosen) ?? effect.strips,
                        })
                    }
                />
            );
        default:
            return null;
    }
}
