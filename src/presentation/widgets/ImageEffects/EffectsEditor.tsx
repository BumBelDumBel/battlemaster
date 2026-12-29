import type { ReactNode } from 'react';
import {
    BLEND_MODES,
    BLOCKS,
    DIRECTIONS,
    EFFECT_TYPES,
    MAX_CURVE,
    MAX_EFFECT_SECONDS,
    MAX_EFFECTS,
    NEW_EFFECTS,
    MOTIONS,
    PATHS,
    PIECE_SHAPES,
    PIECES,
    SHAPES,
    SPEEDS,
    STRIPS,
    type Effect,
} from '@/domain/media/effects.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { useTexts } from '../../i18n/texts.ts';
import { Button, IconButton } from '../Button.tsx';
import { Switch } from '../Choices.tsx';
import { ColorField } from '../ColorField.tsx';
import { Dropdown, Field } from '../Fields.tsx';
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
                                        const { offset, length, strength, curve } = effect;
                                        change(index, {
                                            ...NEW_EFFECTS[type],
                                            curve,
                                            offset,
                                            length,
                                            strength,
                                        });
                                    }}
                                />
                                <OptionFields
                                    effect={effect}
                                    onChange={(changed) => change(index, changed)}
                                />
                            </div>
                            <IconButton
                                icon="delete"
                                label={t('effects.remove', { name: nameOf(effect.type) })}
                                onClick={() => onChange(effects.toSpliced(index, 1))}
                            />
                            {effect.type === 'blend' && (
                                <div className={styles.color}>
                                    <ColorField
                                        label={t('effects.color')}
                                        value={effect.color}
                                        onChange={(color) => {
                                            if (color !== null) change(index, { ...effect, color });
                                        }}
                                    />
                                </div>
                            )}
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
                            <div className={styles.curve}>
                                <Field label={t('effects.curve')}>
                                    {({ id }) => (
                                        <div className={styles.curveSlider}>
                                            <span>{t('effects.late')}</span>
                                            <div className={styles.curveTrack}>
                                                <input
                                                    id={id}
                                                    type="range"
                                                    min={-MAX_CURVE}
                                                    max={MAX_CURVE}
                                                    step={5}
                                                    value={effect.curve}
                                                    aria-valuetext={t(
                                                        effect.curve === 0
                                                            ? 'effects.even'
                                                            : effect.curve > 0
                                                              ? 'effects.earlyBy'
                                                              : 'effects.lateBy',
                                                        { percent: Math.abs(effect.curve) },
                                                    )}
                                                    onChange={({ target }) =>
                                                        change(index, {
                                                            ...effect,
                                                            curve: Number(target.value),
                                                        })
                                                    }
                                                />
                                                <span aria-hidden>{t('effects.linear')}</span>
                                            </div>
                                            <span>{t('effects.early')}</span>
                                        </div>
                                    )}
                                </Field>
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

interface OptionProps<Value extends string | number> {
    label: string;
    value: Value;
    values: readonly Value[];
    nameOf(value: Value): string;
    onChange(value: Value): void;
}

function Option<Value extends string | number>({
    label,
    value,
    values,
    nameOf,
    onChange,
}: OptionProps<Value>) {
    return (
        <Dropdown
            label={label}
            value={String(value)}
            options={values.map((other) => ({ value: String(other), label: nameOf(other) }))}
            onChange={(chosen) => onChange(values.find((other) => String(other) === chosen) ?? value)}
        />
    );
}

/** The additional settings that some effects have. */
function OptionFields({ effect, onChange }: { effect: Effect; onChange(effect: Effect): void }) {
    const t = useTexts();
    switch (effect.type) {
        case 'pixelate':
            return (
                <Option
                    label={t('effects.blocks')}
                    value={effect.blocks}
                    values={BLOCKS}
                    nameOf={(blocks) => t(`effects.blockKinds.${blocks}`)}
                    onChange={(blocks) => onChange({ ...effect, blocks })}
                />
            );
        case 'desaturate':
        case 'blur':
            return null;
        case 'blend':
            return (
                <Option
                    label={t('effects.mode')}
                    value={effect.mode}
                    values={BLEND_MODES}
                    nameOf={(mode) => t(`effects.modes.${mode}`)}
                    onChange={(mode) => onChange({ ...effect, mode })}
                />
            );
        case 'puzzle':
            return (
                <>
                    <Option
                        label={t('effects.pieceShape')}
                        value={effect.shape}
                        values={PIECE_SHAPES}
                        nameOf={(shape) => t(`effects.pieceShapes.${shape}`)}
                        onChange={(shape) => onChange({ ...effect, shape })}
                    />
                    <Option
                        label={t('effects.pieces')}
                        value={effect.pieces}
                        values={PIECES}
                        nameOf={(pieces) => t(`effects.pieceSizes.${pieces}`)}
                        onChange={(pieces) => onChange({ ...effect, pieces })}
                    />
                    <Switch
                        label={t('effects.outline')}
                        checked={effect.outline}
                        onChange={(outline) => onChange({ ...effect, outline })}
                    />
                </>
            );
        case 'flashlight':
            return (
                <>
                    <Option
                        label={t('effects.path')}
                        value={effect.path}
                        values={PATHS}
                        nameOf={(path) => t(`effects.paths.${path}`)}
                        onChange={(path) => onChange({ ...effect, path })}
                    />
                    <Option
                        label={t('effects.speed')}
                        value={effect.speed}
                        values={SPEEDS}
                        nameOf={(speed) => t(`effects.speeds.${speed}`)}
                        onChange={(speed) => onChange({ ...effect, speed })}
                    />
                </>
            );
        case 'deform':
            return (
                <Option
                    label={t('effects.shape')}
                    value={effect.shape}
                    values={SHAPES}
                    nameOf={(shape) => t(`effects.shapes.${shape}`)}
                    onChange={(shape) => onChange({ ...effect, shape })}
                />
            );
        case 'move':
            return (
                <Option
                    label={t('effects.motion')}
                    value={effect.motion}
                    values={MOTIONS}
                    nameOf={(motion) => t(`effects.motions.${motion}`)}
                    onChange={(motion) => onChange({ ...effect, motion })}
                />
            );
        case 'shredder':
            return (
                <>
                    <Option
                        label={t('effects.direction')}
                        value={effect.direction}
                        values={DIRECTIONS}
                        nameOf={(direction) => t(`effects.directions.${direction}`)}
                        onChange={(direction) => onChange({ ...effect, direction })}
                    />
                    <Option
                        label={t('effects.strips')}
                        value={effect.strips}
                        values={STRIPS}
                        nameOf={(strips) => String(strips)}
                        onChange={(strips) => onChange({ ...effect, strips })}
                    />
                </>
            );
    }
}
