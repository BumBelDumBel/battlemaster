import type { ReactNode } from 'react';
import type { BuzzerPoints } from '@/domain/battle/buzzerPoints.ts';
import type { InheritanceEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { useTexts } from '@/presentation/i18n/texts.ts';
import { Card, FieldRow } from '@/presentation/widgets/Card.tsx';
import { common, type CommonValue } from '@/presentation/widgets/commonValue.ts';
import { InheritableGroup } from '@/presentation/widgets/InheritableGroup.tsx';
import { IntegerField } from '@/presentation/widgets/NumberField.tsx';
import { SecondsChoice } from '@/presentation/widgets/SecondsChoice.tsx';
import { ChoiceField, Switch } from '@/presentation/widgets/Choices.tsx';
import { NothingLeftField, StrikeCountField } from '@/presentation/widgets/StrikeFields.tsx';
import { BuzzerPointsFields, PointsField } from '@/presentation/widgets/PointsFields.tsx';
import { withoutSetting, withOwnSetting } from '../logic/editing.ts';
import { KINDS, type Game, type Kind, type RoundOf } from '../logic/schema.ts';
import {
    ANSWERING,
    inheritedSettings,
    MAX_REVEAL_SECONDS,
    MAX_SECONDS,
    MIN_REVEAL_SECONDS,
    MIN_SECONDS,
    resolveSettings,
    TIMER_STARTS,
    type Answering,
    type ChoiceTimer,
    type LiarSettings,
    type Settings,
    type StrikeSettings,
} from '../logic/settings.ts';
import styles from './Editor.module.css';
import { KIND_LOOK } from './kindLook.ts';
import { useGameTexts } from './texts.ts';

function SecondsField(props: CommonValue<number> & { label: string; onChange(value: number): void }) {
    return <IntegerField min={MIN_SECONDS} max={MAX_SECONDS} {...props} />;
}

/** For all rounds without own values. */
export function InheritanceEditor({ game, onChange }: InheritanceEditorProps<Game>) {
    const t = useGameTexts();
    /** What the fields of a kind need. */
    const of = <K extends Kind>(kind: K) => ({
        settings: inheritedSettings(game, kind),
        onChange: (changes: Partial<Settings[K]>) =>
            onChange({
                ...game,
                inheritance: { ...game.inheritance, [kind]: { ...game.inheritance?.[kind], ...changes } },
            }),
    });
    const fields: Record<Kind, ReactNode> = {
        rapid: <RapidDefaults {...of('rapid')} />,
        liar: <LiarDefaults {...of('liar')} />,
        higherLower: <HigherLowerDefaults {...of('higherLower')} />,
    };
    return (
        <div className={styles.editor}>
            {KINDS.map((kind) => (
                <Card key={kind} icon={KIND_LOOK[kind].icon} title={t(`kinds.${kind}`)}>
                    {fields[kind]}
                </Card>
            ))}
        </div>
    );
}

interface DefaultsProps<K extends Kind> {
    settings: Settings[K];
    onChange(changes: Partial<Settings[K]>): void;
}

const single = <T,>(value: T): CommonValue<T> => ({ value, isMixed: false });

function LiarDefaults({ settings, onChange }: DefaultsProps<'liar'>) {
    const t = useGameTexts();
    return (
        <>
            <FieldRow>
                <SecondsField
                    label={t('editor.secondsPerItem')}
                    {...single(settings.seconds)}
                    onChange={(seconds) => onChange({ seconds })}
                />
            </FieldRow>
            <BuzzerPointsFields
                values={[settings.points]}
                onChange={(change) => onChange({ points: change(settings.points) })}
            />
        </>
    );
}

/** All kinds in which the last one standing wins. */
type StrikeKind = { [K in Kind]: Settings[K] extends StrikeSettings ? K : never }[Kind];

function StrikeDefaults({
    settings: { strikes, points, nothingLeft },
    onChange,
}: {
    settings: StrikeSettings;
    onChange(changes: Partial<StrikeSettings>): void;
}) {
    const t = useGameTexts();
    return (
        <>
            <StrikeCountField {...single(strikes)} onChange={(changed) => onChange({ strikes: changed })} />
            <FieldRow>
                <PointsField
                    label={t('editor.pointsForWinning')}
                    {...single(points)}
                    onChange={(changed) => onChange({ points: changed })}
                />
            </FieldRow>
            <NothingLeftField
                {...single(nothingLeft)}
                hasOneStrike={strikes === 1}
                onChange={(changed) => onChange({ nothingLeft: changed })}
            />
        </>
    );
}

function AnsweringField(props: CommonValue<Answering> & { onChange(value: Answering): void }) {
    const t = useGameTexts();
    return (
        <ChoiceField
            label={t('editor.answering')}
            {...props}
            options={ANSWERING.map((value) => ({
                value,
                label: t(`editor.answeringOptions.${value}`),
                hint: t(`editor.answeringHints.${value}`),
            }))}
        />
    );
}

function RevealSecondsField(props: CommonValue<number> & { onChange(value: number): void }) {
    const t = useGameTexts();
    return (
        <IntegerField
            label={t('editor.revealSeconds')}
            min={MIN_REVEAL_SECONDS}
            max={MAX_REVEAL_SECONDS}
            {...props}
        />
    );
}

function RapidDefaults({ settings, onChange }: DefaultsProps<'rapid'>) {
    const t = useGameTexts();
    return (
        <>
            <FieldRow>
                <SecondsField
                    label={t('editor.secondsPerQuestion')}
                    {...single(settings.seconds)}
                    onChange={(seconds) => onChange({ seconds })}
                />
                <RevealSecondsField
                    {...single(settings.revealSeconds)}
                    onChange={(revealSeconds) => onChange({ revealSeconds })}
                />
            </FieldRow>
            <AnsweringField
                {...single(settings.answering)}
                onChange={(answering) => onChange({ answering })}
            />
            <StrikeDefaults settings={settings} onChange={onChange} />
        </>
    );
}

/** When it starts, how long it takes, and what happens at the end. */
function ChoiceTimerFields({
    values,
    onChange,
}: {
    values: readonly ChoiceTimer[];
    onChange(change: (timer: ChoiceTimer) => ChoiceTimer): void;
}) {
    const t = useGameTexts();
    const autoLogins = common(values, ({ autoLogin }) => autoLogin);
    return (
        <>
            <FieldRow>
                <ChoiceField
                    label={t('editor.timerStart')}
                    hint={t('editor.timerHint')}
                    {...common(values, ({ start }) => start)}
                    options={TIMER_STARTS.map((value) => ({
                        value,
                        label: t(`editor.timerStarts.${value}`),
                    }))}
                    onChange={(start) => onChange((timer) => ({ ...timer, start }))}
                />
                <SecondsChoice
                    label={t('editor.timerSeconds')}
                    {...common(values, ({ seconds }) => seconds)}
                    onChange={(seconds) => onChange((timer) => ({ ...timer, seconds }))}
                />
            </FieldRow>
            <Switch
                label={t('editor.autoLogin')}
                hints={{ on: t('editor.autoLoginOn'), off: t('editor.autoLoginOff') }}
                checked={autoLogins.value}
                isMixed={autoLogins.isMixed}
                onChange={(autoLogin) => onChange((timer) => ({ ...timer, autoLogin }))}
            />
        </>
    );
}

function HigherLowerDefaults({ settings, onChange }: DefaultsProps<'higherLower'>) {
    return (
        <>
            <ChoiceTimerFields
                values={[settings.timer]}
                onChange={(change) => onChange({ timer: change(settings.timer) })}
            />
            <StrikeDefaults settings={settings} onChange={onChange} />
        </>
    );
}

interface InheritableProps<K extends Kind> {
    game: Game;
    /** More than one if several rounds are edited together. */
    rounds: readonly RoundOf<K>[];
    onChange(change: (round: RoundOf<K>) => RoundOf<K>): void;
}

/** Everything that a setting needs to be either inherited or an own value. */
function useInheritable<K extends Kind>({ game, rounds, onChange }: InheritableProps<K>) {
    return {
        valueOf: <Key extends keyof Settings[K]>(key: Key) =>
            common(rounds, (round) => resolveSettings(game, round)[key]),
        set: (changes: Partial<Settings[K]>) => onChange((round) => ({ ...round, ...changes })),
        groupFor: (key: keyof Settings[K] & string) => ({
            isOwn: common(rounds, (round) => key in round),
            onInherit: () => onChange((round) => withoutSetting(round, key) as RoundOf<K>),
            onOwn: () => onChange((round) => withOwnSetting(game, round, key)),
        }),
    };
}

/** What happens to the points, as short as possible. */
function useBuzzerPointsTags() {
    const appText = useTexts();
    return ({ correct, wrongEffect, wrong }: BuzzerPoints) => [
        `${appText('points.correct')}: ${correct}`,
        `${appText(`points.wrongEffects.${wrongEffect}`)}${wrongEffect === 'none' ? '' : `: ${wrong}`}`,
    ];
}

export function LiarSettingsFields(props: InheritableProps<'liar'>) {
    const t = useGameTexts();
    const tagsOf = useBuzzerPointsTags();
    const { game, rounds, onChange } = props;
    const inherited: LiarSettings = inheritedSettings(game, 'liar');
    const { valueOf, set, groupFor } = useInheritable(props);
    return (
        <>
            <InheritableGroup
                icon="clock"
                label={t('editor.time')}
                tags={[t('editor.secondsTag', { count: inherited.seconds })]}
                {...groupFor('seconds')}
            >
                <FieldRow>
                    <SecondsField
                        label={t('editor.secondsPerItem')}
                        {...valueOf('seconds')}
                        onChange={(seconds) => set({ seconds })}
                    />
                </FieldRow>
            </InheritableGroup>
            <InheritableGroup
                icon="star"
                label={t('editor.points')}
                tags={tagsOf(inherited.points)}
                {...groupFor('points')}
            >
                <BuzzerPointsFields
                    values={rounds.map((round) => resolveSettings(game, round).points)}
                    onChange={(change) =>
                        onChange((round) => ({
                            ...round,
                            points: change(resolveSettings(game, round).points),
                        }))
                    }
                />
            </InheritableGroup>
        </>
    );
}

/** Strikes, points, and what happens if nothing is left. */
function StrikeFields<K extends StrikeKind>(props: InheritableProps<K> & { kind: K }) {
    const t = useGameTexts();
    const appText = useTexts();
    const { game, rounds } = props;
    const inherited: StrikeSettings = inheritedSettings(game, props.kind);
    const { set, groupFor } = useInheritable(props);
    const change = (changes: Partial<StrikeSettings>) => set(changes as Partial<Settings[K]>);
    const resolve = (round: RoundOf<K>): StrikeSettings => resolveSettings(game, round);
    return (
        <>
            <InheritableGroup
                icon="close"
                label={appText('strikes.title')}
                tags={[appText('strikes.tag', { count: inherited.strikes })]}
                {...groupFor('strikes')}
            >
                <StrikeCountField
                    {...common(rounds, (round) => resolve(round).strikes)}
                    onChange={(strikes) => change({ strikes })}
                />
            </InheritableGroup>
            <InheritableGroup
                icon="star"
                label={t('editor.points')}
                tags={[t('editor.pointsTag', { count: inherited.points })]}
                {...groupFor('points')}
            >
                <FieldRow>
                    <PointsField
                        label={t('editor.pointsForWinning')}
                        {...common(rounds, (round) => resolve(round).points)}
                        onChange={(points) => change({ points })}
                    />
                </FieldRow>
            </InheritableGroup>
            <InheritableGroup
                icon="players"
                label={appText('strikes.nothingLeft')}
                tags={[appText(`strikes.nothingLeftOptions.${inherited.nothingLeft}`)]}
                {...groupFor('nothingLeft')}
            >
                <NothingLeftField
                    {...common(rounds, (round) => resolve(round).nothingLeft)}
                    hasOneStrike={rounds.every((round) => resolve(round).strikes === 1)}
                    onChange={(nothingLeft) => change({ nothingLeft })}
                />
            </InheritableGroup>
        </>
    );
}

export function RapidSettingsFields(props: InheritableProps<'rapid'>) {
    const t = useGameTexts();
    const inherited = inheritedSettings(props.game, 'rapid');
    const { valueOf, set, groupFor } = useInheritable(props);
    return (
        <>
            <InheritableGroup
                icon="clock"
                label={t('editor.time')}
                tags={[t('editor.secondsTag', { count: inherited.seconds })]}
                {...groupFor('seconds')}
            >
                <FieldRow>
                    <SecondsField
                        label={t('editor.secondsPerQuestion')}
                        {...valueOf('seconds')}
                        onChange={(seconds) => set({ seconds })}
                    />
                </FieldRow>
            </InheritableGroup>
            <InheritableGroup
                icon="visible"
                label={t('editor.reveal')}
                tags={[t('editor.secondsTag', { count: inherited.revealSeconds })]}
                {...groupFor('revealSeconds')}
            >
                <FieldRow>
                    <RevealSecondsField
                        {...valueOf('revealSeconds')}
                        onChange={(revealSeconds) => set({ revealSeconds })}
                    />
                </FieldRow>
            </InheritableGroup>
            <InheritableGroup
                icon="check"
                label={t('editor.answering')}
                tags={[t(`editor.answeringOptions.${inherited.answering}`)]}
                {...groupFor('answering')}
            >
                <AnsweringField {...valueOf('answering')} onChange={(answering) => set({ answering })} />
            </InheritableGroup>
            <StrikeFields {...props} kind="rapid" />
        </>
    );
}

export function HigherLowerSettingsFields(props: InheritableProps<'higherLower'>) {
    const t = useGameTexts();
    const { game, rounds, onChange } = props;
    const { timer } = inheritedSettings(game, 'higherLower');
    const { groupFor } = useInheritable(props);
    return (
        <>
            <StrikeFields {...props} kind="higherLower" />
            <InheritableGroup
                icon="clock"
                label={t('editor.timer')}
                tags={[
                    t(`editor.timerStarts.${timer.start}`),
                    ...(timer.start === 'item' ? [t('editor.secondsTag', { count: timer.seconds })] : []),
                ]}
                {...groupFor('timer')}
            >
                <ChoiceTimerFields
                    values={rounds.map((round) => resolveSettings(game, round).timer)}
                    onChange={(change) =>
                        onChange((round) => ({ ...round, timer: change(resolveSettings(game, round).timer) }))
                    }
                />
            </InheritableGroup>
        </>
    );
}
