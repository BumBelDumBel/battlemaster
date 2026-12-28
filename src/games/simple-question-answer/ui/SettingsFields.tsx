import { useTexts } from '@/presentation/i18n/texts.ts';
import type { ReactNode } from 'react';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { FieldRow } from '@/presentation/widgets/Card.tsx';
import { ChoiceField, Switch, Tags } from '@/presentation/widgets/Choices.tsx';
import { Dropdown } from '@/presentation/widgets/Fields.tsx';
import { Icon, type IconName } from '@/presentation/widgets/Icon.tsx';
import { IntegerField } from '@/presentation/widgets/NumberField.tsx';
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
import { common, type CommonValue } from './common.ts';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';

interface FieldsProps<Value> {
    /** More than one if several rounds are edited together. All of them are for the same answer type. */
    values: readonly Value[];
    onChange(change: (value: Value) => Value): void;
}

interface PointsFieldProps extends CommonValue<number> {
    label: string;
    disabled?: boolean;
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
        <FieldRow>
            <CorrectField values={values} onChange={onChange} />
            <ChoiceField
                label={t('settings.wrongEffect')}
                value={effect.value}
                isMixed={effect.isMixed}
                options={WRONG_EFFECTS.map((value) => ({
                    value,
                    label: t(`settings.wrongEffects.${value}`),
                }))}
                onChange={(wrongEffect) => onChange((value) => ({ ...value, wrongEffect }))}
            />
            <PointsField
                label={t('settings.wrong')}
                disabled={!effect.isMixed && effect.value === 'none'}
                {...common(values, ({ wrong }) => wrong)}
                onChange={(wrong) => onChange((value) => ({ ...value, wrong }))}
            />
        </FieldRow>
    );
}

function DistancePointsFields({ values, onChange }: FieldsProps<DistancePoints>) {
    const t = useGameTexts();
    const strategy = common(values, (value) => value.strategy);
    return (
        <FieldRow>
            <ChoiceField
                label={t('settings.strategy')}
                value={strategy.value}
                isMixed={strategy.isMixed}
                options={STRATEGIES.map((value) => ({
                    value,
                    label: t(`settings.strategies.${value}`),
                    hint: t(`settings.strategyHints.${value}`),
                }))}
                onChange={(chosen) => onChange((value) => ({ ...value, strategy: chosen }))}
            />
            <PointsField
                label={t('settings.closest')}
                disabled={!strategy.isMixed && strategy.value === 'ranked'}
                {...common(values, ({ closest }) => closest)}
                onChange={(closest) => onChange((value) => ({ ...value, closest }))}
            />
            <PointsField
                label={t('settings.bonus')}
                {...common(values, ({ bonus }) => bonus)}
                onChange={(bonus) => onChange((value) => ({ ...value, bonus }))}
            />
        </FieldRow>
    );
}

interface SecondsProps {
    label: string;
    value: TimerSeconds;
    isMixed?: boolean;
    onChange(value: TimerSeconds): void;
}

const findSeconds = (text: string) => TIMER_SECONDS.find((count) => String(count) === text);

/** For the host, who has little space. */
export function SecondsDropdown({ value, onChange, ...rest }: SecondsProps) {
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
                const seconds = findSeconds(chosen);
                if (seconds) onChange(seconds);
            }}
        />
    );
}

function SecondsChoice({ value, onChange, ...rest }: SecondsProps) {
    const t = useGameTexts();
    return (
        <ChoiceField
            {...rest}
            look="chips"
            value={String(value)}
            options={TIMER_SECONDS.map((count) => ({
                value: String(count),
                label: t('settings.secondsShort', { count }),
            }))}
            onChange={(chosen) => {
                const seconds = findSeconds(chosen);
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
            <FieldRow>
                <ChoiceField
                    label={t('settings.start')}
                    hint={t('settings.manualHint')}
                    value={start.value}
                    isMixed={start.isMixed}
                    options={starts.map((value) => ({ value, label: t(`settings.starts.${value}`) }))}
                    onChange={(chosen) => onChange((value) => ({ ...value, start: chosen }) as AnyTimer)}
                />
                <SecondsChoice
                    label={t('settings.seconds')}
                    {...seconds}
                    onChange={(chosen) => onChange((value) => ({ ...value, seconds: chosen }))}
                />
            </FieldRow>
            {logins.length > 0 && (
                <Switch
                    label={t('settings.autoLogin')}
                    hints={{ on: t('settings.autoLoginOn'), off: t('settings.autoLoginOff') }}
                    checked={autoLogin.value}
                    isMixed={autoLogin.isMixed}
                    onChange={(checked) => onChange((value) => ({ ...value, autoLogin: checked }))}
                />
            )}
        </>
    );
}

/** Describes settings in a few words, so that nobody has to open them. */
export function useSettingTags() {
    const t = useGameTexts();
    const signed = (value: number) => (value === 0 ? '0' : `+${formatNumber(value)}`);
    return {
        points: (points: AnyPoints): string[] => {
            if ('strategy' in points) {
                const { strategy, closest, bonus } = points;
                return [
                    strategy === 'ranked'
                        ? t('settings.tags.ranked')
                        : t('settings.tags.closest', { points: signed(closest) }),
                    ...(bonus > 0 ? [t('settings.tags.bonus', { points: signed(bonus) })] : []),
                ];
            }
            const correct = t('settings.tags.correct', { points: signed(points.correct) });
            if (!('wrongEffect' in points) || points.wrongEffect === 'none') return [correct];
            const { wrongEffect, wrong } = points;
            return [
                correct,
                wrongEffect === 'lose'
                    ? t('settings.tags.lose', { points: wrong === 0 ? '0' : `−${formatNumber(wrong)}` })
                    : t('settings.tags.others', { points: signed(wrong) }),
            ];
        },
        timer: (timer: AnyTimer): string[] => [
            t('settings.secondsShort', { count: timer.seconds }),
            t(`settings.tags.${timer.start}`),
            ...('autoLogin' in timer && !timer.autoLogin ? [t('settings.tags.noAutoLogin')] : []),
        ],
    };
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
    const app = useTexts();
    const describe = useSettingTags();
    const [first] = values;
    if (!first) return null;
    const inherited = inheritedSettings(game, first.type);

    const group = (key: 'points' | 'timer', icon: IconName, tags: string[], fields: ReactNode) => {
        const isOwn = common(values, (value) => value[key] !== undefined);
        const inherits = !isOwn.isMixed && !isOwn.value;
        return (
            <div className={styles.group}>
                <div className={styles.groupHead}>
                    <Icon name={icon} />
                    <strong>{t(`settings.${key}`)}</strong>
                    {inherits && <Tags items={tags} />}
                    {isOwn.isMixed && <Tags items={[app('common.multiple')]} />}
                    <div className={styles.groupChoice}>
                        <ChoiceField
                            label={t(`settings.${key}`)}
                            hidesLabel
                            value={isOwn.value ? 'own' : 'inherit'}
                            isMixed={isOwn.isMixed}
                            options={(['inherit', 'own'] as const).map((value) => ({
                                value,
                                label: t(`settings.${value}`),
                                // Only what is different from the rest of the game should stand out.
                                ...(value === 'inherit' && { color: 'var(--bm-color-text-muted)' }),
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
                    </div>
                </div>
                {isOwn.value && !isOwn.isMixed && fields}
            </div>
        );
    };

    return (
        <>
            {group(
                'points',
                'star',
                describe.points(inherited.points),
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
                'clock',
                describe.timer(inherited.timer),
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
