import type { ReactNode } from 'react';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { Checkbox, Dropdown } from '@/presentation/widgets/Fields.tsx';
import { IntegerField } from '@/presentation/widgets/NumberField.tsx';
import type { Translate } from '@/presentation/i18n/texts.ts';
import type { AnswerType, Game } from '../logic/schema.ts';
import {
    BUZZER_STARTS,
    inheritedSettings,
    LOGIN_STARTS,
    MAX_POINTS,
    STRATEGIES,
    TIMER_SECONDS,
    WRONG_EFFECTS,
    type AnyPoints,
    type AnyTimer,
    type BuzzerPoints,
    type CorrectPoints,
    type DistancePoints,
    type LoginTimer,
    type TimerSeconds,
} from '../logic/settings.ts';
import type { en } from '../texts/en.ts';
import { common, type CommonValue } from './common.ts';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';

type Texts = Translate<typeof en>;

interface FieldsProps<Value> {
    /** More than one if several rounds are edited together. All of them are for the same answer type. */
    values: readonly Value[];
    onChange(change: (value: Value) => Value): void;
}

interface PointsFieldProps extends CommonValue<number> {
    label: string;
    onChange(value: number): void;
}

function PointsField(props: PointsFieldProps) {
    return <IntegerField min={0} max={MAX_POINTS} {...props} />;
}

export function PointsFields({ values, onChange }: FieldsProps<AnyPoints>) {
    const [first] = values;
    if (!first) return null;
    // Rounds with the same answer type have the same kind of points.
    if ('strategy' in first) {
        return (
            <DistancePointsFields
                values={values as DistancePoints[]}
                onChange={(change) => onChange((value) => change(value as DistancePoints))}
            />
        );
    }
    if ('wrongEffect' in first) {
        return (
            <BuzzerPointsFields
                values={values as BuzzerPoints[]}
                onChange={(change) => onChange((value) => change(value as BuzzerPoints))}
            />
        );
    }
    return (
        <CorrectField
            values={values as CorrectPoints[]}
            onChange={onChange as FieldsProps<CorrectPoints>['onChange']}
        />
    );
}

function CorrectField<Value extends CorrectPoints>({ values, onChange }: FieldsProps<Value>) {
    const t = useGameTexts();
    return (
        <PointsField
            label={t('settings.correct')}
            {...common(values, ({ correct }) => correct)}
            onChange={(correct) => onChange((value) => ({ ...value, correct }))}
        />
    );
}

function BuzzerPointsFields({ values, onChange }: FieldsProps<BuzzerPoints>) {
    const t = useGameTexts();
    const effect = common(values, ({ wrongEffect }) => wrongEffect);
    return (
        <div className={styles.columns}>
            <CorrectField values={values} onChange={onChange} />
            <Dropdown
                label={t('settings.wrongEffect')}
                value={effect.value}
                isMixed={effect.isMixed}
                options={WRONG_EFFECTS.map((value) => ({
                    value,
                    label: t(`settings.wrongEffects.${value}`),
                }))}
                onChange={(wrongEffect) => onChange((value) => ({ ...value, wrongEffect }))}
            />
            {(effect.isMixed || effect.value !== 'none') && (
                <PointsField
                    label={t('settings.wrong')}
                    {...common(values, ({ wrong }) => wrong)}
                    onChange={(wrong) => onChange((value) => ({ ...value, wrong }))}
                />
            )}
        </div>
    );
}

function DistancePointsFields({ values, onChange }: FieldsProps<DistancePoints>) {
    const t = useGameTexts();
    const strategy = common(values, (value) => value.strategy);
    return (
        <div className={styles.columns}>
            <Dropdown
                label={t('settings.strategy')}
                hint={strategy.isMixed ? undefined : t(`settings.strategyHints.${strategy.value}`)}
                value={strategy.value}
                isMixed={strategy.isMixed}
                options={STRATEGIES.map((value) => ({ value, label: t(`settings.strategies.${value}`) }))}
                onChange={(chosen) => onChange((value) => ({ ...value, strategy: chosen }))}
            />
            {(strategy.isMixed || strategy.value === 'closest') && (
                <PointsField
                    label={t('settings.closest')}
                    {...common(values, ({ closest }) => closest)}
                    onChange={(closest) => onChange((value) => ({ ...value, closest }))}
                />
            )}
            <PointsField
                label={t('settings.bonus')}
                {...common(values, ({ bonus }) => bonus)}
                onChange={(bonus) => onChange((value) => ({ ...value, bonus }))}
            />
        </div>
    );
}

interface SecondsDropdownProps {
    label: string;
    value: TimerSeconds;
    isMixed?: boolean;
    onChange(value: TimerSeconds): void;
}

export function SecondsDropdown({ value, onChange, ...rest }: SecondsDropdownProps) {
    const t = useGameTexts();
    return (
        <Dropdown
            {...rest}
            value={String(value)}
            options={TIMER_SECONDS.map((count) => ({
                value: String(count),
                label: t('settings.secondsValue', { count }),
            }))}
            onChange={(chosen) => {
                const seconds = TIMER_SECONDS.find((count) => String(count) === chosen);
                if (seconds) onChange(seconds);
            }}
        />
    );
}

export function TimerFields({ values, onChange }: FieldsProps<AnyTimer>) {
    const t = useGameTexts();
    const start = common<AnyTimer, AnyTimer['start']>(values, (value) => value.start);
    const seconds = common(values, (value) => value.seconds);
    const logins = values.filter((value): value is LoginTimer => 'autoLogin' in value);
    const autoLogin = common(logins, (value) => value.autoLogin);
    const starts = logins.length > 0 ? LOGIN_STARTS : BUZZER_STARTS;
    return (
        <>
            <div className={styles.columns}>
                <Dropdown
                    label={t('settings.start')}
                    value={start.value}
                    isMixed={start.isMixed}
                    options={starts.map((value) => ({ value, label: t(`settings.starts.${value}`) }))}
                    onChange={(chosen) => onChange((value) => ({ ...value, start: chosen }) as AnyTimer)}
                />
                <SecondsDropdown
                    label={t('settings.seconds')}
                    {...seconds}
                    onChange={(chosen) => onChange((value) => ({ ...value, seconds: chosen }))}
                />
            </div>
            {logins.length > 0 && (
                <Checkbox
                    label={t('settings.autoLogin')}
                    checked={autoLogin.value}
                    isMixed={autoLogin.isMixed}
                    onChange={(checked) => onChange((value) => ({ ...value, autoLogin: checked }))}
                />
            )}
        </>
    );
}

function describePoints(t: Texts, points: AnyPoints): string {
    if ('strategy' in points) {
        const { strategy, closest, bonus } = points;
        return [
            strategy === 'ranked'
                ? t('settings.strategies.ranked')
                : `${t('settings.closest')}: ${formatNumber(closest)}`,
            `${t('settings.bonus')}: ${formatNumber(bonus)}`,
        ].join(', ');
    }
    const correct = `${t('settings.correct')}: ${formatNumber(points.correct)}`;
    if (!('wrongEffect' in points)) return correct;
    const { wrongEffect, wrong } = points;
    const effect = t(`settings.wrongEffects.${wrongEffect}`);
    return `${correct}, ${t('settings.wrongEffect')}: ${effect}${wrongEffect === 'none' ? '' : ` (${formatNumber(wrong)})`}`;
}

function describeTimer(t: Texts, timer: AnyTimer): string {
    return [
        `${t('settings.start')}: ${t(`settings.starts.${timer.start}`)}`,
        t('settings.secondsValue', { count: timer.seconds }),
        ...('autoLogin' in timer
            ? [t(timer.autoLogin ? 'settings.withAutoLogin' : 'settings.withoutAutoLogin')]
            : []),
    ].join(', ');
}

interface InheritableSettingsProps {
    game: Game;
    /** Of the same type. */
    values: readonly AnswerType[];
    onChange(change: (value: AnswerType) => AnswerType): void;
}

/** Points and timer of a round, which are either its own or those of the game. */
export function InheritableSettings({ game, values, onChange }: InheritableSettingsProps) {
    const t = useGameTexts();
    const [first] = values;
    if (!first) return null;
    const inherited = inheritedSettings(game, first.type);

    const group = (key: 'points' | 'timer', summary: string, fields: ReactNode) => {
        const isOwn = common(values, (value) => value[key] !== undefined);
        return (
            <div className={styles.settings}>
                <Dropdown
                    label={t(`settings.${key}`)}
                    hint={isOwn.isMixed || isOwn.value ? undefined : summary}
                    value={isOwn.value ? 'own' : 'inherit'}
                    isMixed={isOwn.isMixed}
                    options={(['inherit', 'own'] as const).map((value) => ({
                        value,
                        label: t(`settings.${value}`),
                    }))}
                    onChange={(chosen) =>
                        chosen === 'inherit'
                            ? onChange((value) => {
                                  const { [key]: _own, ...rest } = value;
                                  return rest;
                              })
                            : onChange((value) => ({ ...value, [key]: value[key] ?? inherited[key] }))
                    }
                />
                {isOwn.value && !isOwn.isMixed && fields}
            </div>
        );
    };

    return (
        <>
            {group(
                'points',
                describePoints(t, inherited.points),
                <PointsFields
                    values={values.map(({ points }) => points ?? inherited.points)}
                    onChange={(changePoints) =>
                        onChange(
                            (value) =>
                                ({
                                    ...value,
                                    points: changePoints(value.points ?? inherited.points),
                                }) as AnswerType,
                        )
                    }
                />,
            )}
            {group(
                'timer',
                describeTimer(t, inherited.timer),
                <TimerFields
                    values={values.map(({ timer }) => timer ?? inherited.timer)}
                    onChange={(changeTimer) =>
                        onChange(
                            (value) =>
                                ({
                                    ...value,
                                    timer: changeTimer(value.timer ?? inherited.timer),
                                }) as AnswerType,
                        )
                    }
                />,
            )}
        </>
    );
}
