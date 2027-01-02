import type { ReactNode } from 'react';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { MAX_STEP_SECONDS, MIN_STEP_SECONDS } from '@/domain/steps.ts';
import { FieldRow } from '@/presentation/widgets/Card.tsx';
import { ChoiceField, Switch } from '@/presentation/widgets/Choices.tsx';
import type { IconName } from '@/presentation/widgets/Icon.tsx';
import { IntegerField } from '@/presentation/widgets/NumberField.tsx';
import type { AnswerType, Game } from '../logic/schema.ts';
import {
    BUZZER_STARTS,
    COLLECT_STARTS,
    FIELD_STRATEGIES,
    inheritedSettings,
    inheritedStepSeconds,
    isStepType,
    LIST_STRATEGIES,
    LOGIN_STARTS,
    ORDER_STRATEGIES,
    MAX_POINTS,
    STANDARD_STEP_SECONDS,
    STRATEGIES,
    TIMER_SECONDS,
    WRONG_EFFECTS,
    type AnyPoints,
    type AnswerTypeName,
    type AnyTimer,
    type BuzzerPoints,
    type CorrectPoints,
    type CountPoints,
    type HintPoints,
    type DistancePoints,
    type LoginTimer,
    type StepTypeName,
    type TimerSeconds,
} from '../logic/settings.ts';
import { common, type CommonValue } from './common.ts';
import styles from './Editor.module.css';
import { InheritableGroup } from './InheritableGroup.tsx';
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

/** A pin can hit an area, and everything else can only be exactly right. */
const isPinType = (type: AnswerTypeName) => type === 'map' || type === 'imagePin';

interface PointsFieldsProps extends FieldsProps<AnyPoints> {
    type: AnswerTypeName;
    /** The bonus is only for a hit, which some solutions on a map do not have. */
    hasNoBonus?: boolean;
}

export function PointsFields({ type, hasNoBonus = false, values, onChange }: PointsFieldsProps) {
    const [first] = values;
    if (!first) return null;
    // Rounds with the same answer type have the same kind of points.
    if ('strategy' in first && !('closest' in first)) {
        return (
            <CountPointsFields
                strategies={
                    type === 'field'
                        ? FIELD_STRATEGIES
                        : type === 'nameMany'
                          ? LIST_STRATEGIES
                          : ORDER_STRATEGIES
                }
                values={values as CountPoints[]}
                onChange={(change) => onChange((value) => change(value as CountPoints))}
            />
        );
    }
    if ('strategy' in first) {
        return (
            <DistancePointsFields
                isMap={isPinType(type)}
                hasNoBonus={hasNoBonus}
                values={values as DistancePoints[]}
                onChange={(change) => onChange((value) => change(value as DistancePoints))}
            />
        );
    }
    if ('wrongEffect' in first) {
        return (
            <BuzzerPointsFields
                values={values as (BuzzerPoints | HintPoints)[]}
                onChange={(change) => onChange((value) => change(value as BuzzerPoints | HintPoints))}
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

function BuzzerPointsFields({ values, onChange }: FieldsProps<BuzzerPoints | HintPoints>) {
    const t = useGameTexts();
    const hasCorrect = values.every((value) => 'correct' in value);
    const effect = common(values, ({ wrongEffect }) => wrongEffect);
    return (
        <FieldRow>
            {hasCorrect && (
                <CorrectField
                    values={values}
                    onChange={(change) => onChange((value) => change(value as BuzzerPoints))}
                />
            )}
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

interface DistancePointsFieldsProps extends FieldsProps<DistancePoints> {
    isMap: boolean;
    hasNoBonus: boolean;
}

function DistancePointsFields({ isMap, hasNoBonus, values, onChange }: DistancePointsFieldsProps) {
    const t = useGameTexts();
    const strategy = common(values, (value) => value.strategy);
    const bonusPoints = common(values, ({ bonus }) => bonus);
    const hints = isMap ? 'mapStrategyHints' : 'strategyHints';
    return (
        <>
            <FieldRow>
                <ChoiceField
                    label={t('settings.strategy')}
                    value={strategy.value}
                    isMixed={strategy.isMixed}
                    options={STRATEGIES.map((value) => ({
                        value,
                        label: t(`settings.strategies.${value}`),
                        hint: t(`settings.${hints}.${value}`),
                    }))}
                    onChange={(chosen) => onChange((value) => ({ ...value, strategy: chosen }))}
                />
                <PointsField
                    label={t(isMap ? 'settings.mapClosest' : 'settings.closest')}
                    disabled={!strategy.isMixed && strategy.value === 'ranked'}
                    {...common(values, ({ closest }) => closest)}
                    onChange={(closest) => onChange((value) => ({ ...value, closest }))}
                />
                <PointsField
                    label={t(isMap ? 'settings.mapBonus' : 'settings.bonus')}
                    // One that has no effect can still be removed.
                    disabled={hasNoBonus && !bonusPoints.isMixed && bonusPoints.value === 0}
                    {...bonusPoints}
                    onChange={(bonus) => onChange((value) => ({ ...value, bonus }))}
                />
            </FieldRow>
            {isMap && <p className={styles.addHint}>{t('settings.onlyHits')}</p>}
        </>
    );
}

/** For answers that consist of several parts. */
function CountPointsFields({
    strategies,
    values,
    onChange,
}: FieldsProps<CountPoints> & { strategies: readonly CountPoints['strategy'][] }) {
    const t = useGameTexts();
    const strategy = common(values, (value) => value.strategy);
    return (
        <FieldRow>
            <ChoiceField
                label={t('settings.strategy')}
                value={strategy.value}
                isMixed={strategy.isMixed}
                options={strategies.map((value) => ({
                    value,
                    label: t(`settings.countStrategies.${value}`),
                    hint: t(`settings.countStrategyHints.${value}`),
                }))}
                onChange={(chosen) => onChange((value) => ({ ...value, strategy: chosen }))}
            />
            <PointsField
                label={t('settings.correct')}
                disabled={!strategy.isMixed && strategy.value === 'ranked'}
                {...common(values, ({ correct }) => correct)}
                onChange={(correct) => onChange((value) => ({ ...value, correct }))}
            />
        </FieldRow>
    );
}

interface SecondsProps {
    label: string;
    /** For the host, who has little space. */
    isStretched?: boolean;
    value: TimerSeconds;
    isMixed?: boolean;
    onChange(value: TimerSeconds): void;
}

const findSeconds = (text: string) => TIMER_SECONDS.find((count) => String(count) === text);

export function SecondsChoice({ value, isStretched = false, onChange, ...rest }: SecondsProps) {
    const t = useGameTexts();
    return (
        <ChoiceField
            {...rest}
            look={isStretched ? 'segments' : 'chips'}
            isStretched={isStretched}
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

export function TimerFields({ type, values, onChange }: FieldsProps<AnyTimer> & { type: AnswerTypeName }) {
    const t = useGameTexts();
    const start = common<AnyTimer, AnyTimer['start']>(values, (value) => value.start);
    const seconds = common(values, (value) => value.seconds);
    const logins = values.filter((value): value is LoginTimer => 'autoLogin' in value);
    const autoLogin = common(logins, (value) => value.autoLogin);
    const isCollecting = type === 'nameMany' || type === 'field';
    const starts = isCollecting ? COLLECT_STARTS : logins.length > 0 ? LOGIN_STARTS : BUZZER_STARTS;
    return (
        <>
            <FieldRow>
                <ChoiceField
                    label={t('settings.start')}
                    hint={t(isCollecting ? 'settings.hostHint' : 'settings.manualHint')}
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

interface StepFieldsProps {
    type: StepTypeName;
    /** Null if only the host goes on. */
    values: readonly (number | null)[];
    onChange(value: number | null): void;
}

export function StepFields({ type, values, onChange }: StepFieldsProps) {
    const t = useGameTexts();
    const standard = STANDARD_STEP_SECONDS[type];
    const isAuto = common(values, (value) => value !== null);
    const seconds = common(values, (value) => value ?? standard);
    return (
        <FieldRow>
            <Switch
                label={t('steps.autoSetting')}
                hints={{ on: t('steps.autoOn'), off: t('steps.autoOff') }}
                checked={isAuto.value}
                isMixed={isAuto.isMixed}
                onChange={(checked) => onChange(checked ? standard : null)}
            />
            <IntegerField
                label={t('steps.seconds')}
                min={MIN_STEP_SECONDS}
                max={MAX_STEP_SECONDS}
                disabled={!isAuto.isMixed && !isAuto.value}
                {...seconds}
                onChange={onChange}
            />
        </FieldRow>
    );
}

/** Describes settings in a few words, so that nobody has to open them. */
export function useSettingTags() {
    const t = useGameTexts();
    const signed = (value: number) => (value === 0 ? '0' : `+${formatNumber(value)}`);
    return {
        points: (points: AnyPoints, type: AnswerTypeName): string[] => {
            if ('strategy' in points && !('closest' in points)) {
                const { strategy, correct } = points;
                return [t(`settings.tags.count.${strategy}`, { points: signed(correct) })];
            }
            if ('strategy' in points) {
                const { strategy, closest, bonus } = points;
                return [
                    strategy === 'ranked'
                        ? t('settings.tags.ranked')
                        : t('settings.tags.closest', { points: signed(closest) }),
                    ...(bonus > 0
                        ? [
                              t(isPinType(type) ? 'settings.tags.mapBonus' : 'settings.tags.bonus', {
                                  points: signed(bonus),
                              }),
                          ]
                        : []),
                ];
            }
            const correct =
                'correct' in points
                    ? t('settings.tags.correct', { points: signed(points.correct) })
                    : t('hints.pointsTag');
            if (!('wrongEffect' in points) || points.wrongEffect === 'none') return [correct];
            const { wrongEffect, wrong } = points;
            return [
                correct,
                wrongEffect === 'lose'
                    ? t('settings.tags.lose', { points: wrong === 0 ? '0' : `−${formatNumber(wrong)}` })
                    : t('settings.tags.others', { points: signed(wrong) }),
            ];
        },
        steps: (seconds: number | null): string[] => [
            seconds === null ? t('settings.tags.manual') : t('steps.tag', { count: seconds }),
        ],
        timer: (timer: AnyTimer): string[] => [
            ...(timer.start === 'none' ? [] : [t('settings.secondsShort', { count: timer.seconds })]),
            t(`settings.tags.${timer.start}`),
            ...('autoLogin' in timer && !timer.autoLogin ? [t('settings.tags.noAutoLogin')] : []),
        ],
    };
}

interface InheritableSettingsProps {
    game: Game;
    /** Of the same type. */
    values: readonly AnswerType[];
    hasNoBonus?: boolean;
    onChange(change: (value: AnswerType) => AnswerType): void;
}

/** Points and timer of a round, which are either its own or those of the game. */
export function InheritableSettings({ game, values, hasNoBonus, onChange }: InheritableSettingsProps) {
    const t = useGameTexts();
    const describe = useSettingTags();
    const [first] = values;
    if (!first) return null;
    const inherited = inheritedSettings(game, first.type);

    type Key = 'points' | 'timer' | 'stepSeconds';
    const group = (key: Key, icon: IconName, tags: string[], own: object, fields: ReactNode) => {
        // Not all answer types have all settings.
        const has = (value: AnswerType) => (value as Partial<Record<Key, unknown>>)[key] !== undefined;
        const isOwn = common(values, has);
        return (
            <InheritableGroup
                icon={icon}
                label={t(key === 'stepSeconds' ? 'steps.title' : `settings.${key}`)}
                isOwn={isOwn}
                tags={tags}
                onInherit={() =>
                    onChange((value) => {
                        const { [key]: _own, ...rest } = value as AnswerType & Partial<Record<Key, unknown>>;
                        return rest;
                    })
                }
                onOwn={() => onChange((value) => (has(value) ? value : { ...value, ...own }))}
            >
                {fields}
            </InheritableGroup>
        );
    };

    const steps = () => {
        if (!isStepType(first.type)) return null;
        const inheritedSeconds = inheritedStepSeconds(game, first.type);
        return group(
            'stepSeconds',
            'forward',
            describe.steps(inheritedSeconds),
            { stepSeconds: inheritedSeconds },
            <StepFields
                type={first.type}
                values={values.map((value) =>
                    'stepSeconds' in value && value.stepSeconds !== undefined
                        ? value.stepSeconds
                        : inheritedSeconds,
                )}
                onChange={(stepSeconds) => onChange((value) => ({ ...value, stepSeconds }) as AnswerType)}
            />,
        );
    };

    return (
        <>
            {steps()}
            {group(
                'points',
                'star',
                describe.points(inherited.points, first.type),
                { points: inherited.points },
                <PointsFields
                    type={first.type}
                    hasNoBonus={hasNoBonus ?? false}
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
                { timer: inherited.timer },
                <TimerFields
                    type={first.type}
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
