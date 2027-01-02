import type { BuzzerPoints } from '@/domain/battle/buzzerPoints.ts';
import type { InheritanceEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { useTexts } from '@/presentation/i18n/texts.ts';
import { Card, FieldRow } from '@/presentation/widgets/Card.tsx';
import { common, type CommonValue } from '@/presentation/widgets/commonValue.ts';
import { InheritableGroup } from '@/presentation/widgets/InheritableGroup.tsx';
import { IntegerField } from '@/presentation/widgets/NumberField.tsx';
import { BuzzerPointsFields } from '@/presentation/widgets/PointsFields.tsx';
import { withoutSetting, withOwnSetting } from '../logic/editing.ts';
import { KINDS, type Game, type Kind, type RoundOf } from '../logic/schema.ts';
import {
    inheritedSettings,
    MAX_SECONDS,
    MIN_SECONDS,
    resolveSettings,
    type LiarSettings,
    type Settings,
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
    return (
        <div className={styles.editor}>
            {KINDS.map((kind) => (
                <Card key={kind} icon={KIND_LOOK[kind].icon} title={t(`kinds.${kind}`)}>
                    <LiarDefaults
                        settings={inheritedSettings(game, kind)}
                        onChange={(changes) =>
                            onChange({
                                ...game,
                                inheritance: {
                                    ...game.inheritance,
                                    [kind]: { ...game.inheritance?.[kind], ...changes },
                                },
                            })
                        }
                    />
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
