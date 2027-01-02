import type { InheritanceEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { Tags } from '@/presentation/widgets/Choices.tsx';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { ANSWER_TYPES } from '../logic/editing.ts';
import type { Game } from '../logic/schema.ts';
import {
    inheritedSettings,
    inheritedStepSeconds,
    isStepType,
    type AnswerTypeName,
    type Settings,
} from '../logic/settings.ts';
import { EffectPreview } from '@/presentation/widgets/ImageEffects/EffectPreview.tsx';
import { EffectsEditor } from '@/presentation/widgets/ImageEffects/EffectsEditor.tsx';
import { useEffectNames } from '@/presentation/widgets/ImageEffects/useEffectNames.ts';
import { inheritedPlayback, MEDIA_KINDS, mediaKindOf, seedFor } from '../logic/media.ts';
import { mediaOf } from '../logic/editing.ts';
import { PlaybackFields, usePlaybackTags } from './PlaybackFields.tsx';
import { ANSWER_TYPE_LOOK } from './answerTypeLook.ts';
import styles from './Editor.module.css';
import { PointsFields, StepFields, TimerFields, useSettingTags } from './SettingsFields.tsx';
import { useGameTexts } from './texts.ts';

/** Points, timers and media settings for everything that does not have its own. The types that are used come first. */
export function InheritanceEditor({ game, assets, onChange }: InheritanceEditorProps<Game>) {
    const t = useGameTexts();
    const describe = useSettingTags();
    const describePlayback = usePlaybackTags();
    const { describe: describeEffects } = useEffectNames();
    const effects = game.media?.effects ?? [];
    const parts = game.rounds.flatMap(({ question }) => mediaOf(question));
    const withoutOwnEffects = parts.filter((part) => part.type === 'image' && !part.effects);
    const countOf = (type: AnswerTypeName) =>
        game.rounds.filter(({ answerType }) => answerType.type === type).length;
    // Editing does not change which types are used, so nothing moves meanwhile.
    const sorted = ANSWER_TYPES.toSorted((a, b) => Number(countOf(b) > 0) - Number(countOf(a) > 0));
    const change = (type: AnswerTypeName, changes: Partial<Settings> | { stepSeconds: number | null }) => {
        // Points and timer always belong to the type, but the compiler cannot know that.
        const inheritance = {
            ...game.inheritance,
            [type]: { ...game.inheritance?.[type], ...changes },
        };
        onChange({ ...game, inheritance });
    };
    return (
        <div className={styles.inheritance}>
            <h2 className={styles.heading}>{t('playback.answerTypes')}</h2>
            {sorted.map((type) => {
                const { points, timer } = inheritedSettings(game, type);
                const { icon, color } = ANSWER_TYPE_LOOK[type];
                const count = countOf(type);
                const stepSeconds = isStepType(type) ? inheritedStepSeconds(game, type) : undefined;
                return (
                    <section key={type} aria-label={t(`answerTypes.${type}`)}>
                        <details className={styles.inherited} open={count > 0}>
                            <summary>
                                <span className={styles.typeIcon} style={{ color }}>
                                    <Icon name={icon} />
                                </span>
                                <h3>{t(`answerTypes.${type}`)}</h3>
                                <span className={styles.usage}>{t('settings.usedBy', { count })}</span>
                                <Tags
                                    items={[
                                        ...(stepSeconds === undefined ? [] : describe.steps(stepSeconds)),
                                        ...describe.points(points, type),
                                        ...describe.timer(timer),
                                    ]}
                                />
                                <Icon name="down" className={styles.arrow} />
                            </summary>
                            <div className={styles.inheritedFields}>
                                {isStepType(type) && stepSeconds !== undefined && (
                                    <>
                                        <h4>
                                            <Icon name="forward" />
                                            {t('steps.title')}
                                        </h4>
                                        <StepFields
                                            type={type}
                                            values={[stepSeconds]}
                                            onChange={(changed) => change(type, { stepSeconds: changed })}
                                        />
                                    </>
                                )}
                                <h4>
                                    <Icon name="star" />
                                    {t('settings.points')}
                                </h4>
                                <PointsFields
                                    type={type}
                                    values={[points]}
                                    onChange={(changePoints) =>
                                        change(type, { points: changePoints(points) })
                                    }
                                />
                                <h4>
                                    <Icon name="clock" />
                                    {t('settings.timer')}
                                </h4>
                                <TimerFields
                                    type={type}
                                    values={[timer]}
                                    onChange={(changeTimer) => change(type, { timer: changeTimer(timer) })}
                                />
                            </div>
                        </details>
                    </section>
                );
            })}
            <h2 className={styles.heading}>{t('playback.media')}</h2>
            <section aria-label={t('playback.allEffects')}>
                <details className={styles.inherited} open={effects.length > 0}>
                    <summary>
                        <span className={styles.typeIcon}>
                            <Icon name="star" />
                        </span>
                        <h3>{t('playback.allEffects')}</h3>
                        <span className={styles.usage}>
                            {t('playback.usedBy', { count: withoutOwnEffects.length })}
                        </span>
                        <Tags items={describeEffects(effects)} />
                        <Icon name="down" className={styles.arrow} />
                    </summary>
                    <div className={styles.inheritedFields}>
                        <EffectsEditor
                            effects={effects}
                            onChange={(changed) =>
                                onChange({ ...game, media: { ...game.media, effects: changed } })
                            }
                        >
                            <EffectPreview
                                path={withoutOwnEffects[0]?.value}
                                assets={assets}
                                effects={effects}
                                seed={withoutOwnEffects[0] ? seedFor(withoutOwnEffects[0]) : 0}
                            />
                        </EffectsEditor>
                    </div>
                </details>
            </section>
            {MEDIA_KINDS.map((kind) => {
                const playback = inheritedPlayback(game, kind);
                const count = parts.filter((part) => mediaKindOf(game, part) === kind).length;
                return (
                    <section key={kind} aria-label={t(`playback.kinds.${kind}`)}>
                        <details className={styles.inherited} open={count > 0}>
                            <summary>
                                <span className={styles.typeIcon}>
                                    <Icon name={kind === 'animatedImage' ? 'image' : kind} />
                                </span>
                                <h3>{t(`playback.kinds.${kind}`)}</h3>
                                <span className={styles.usage}>{t('playback.usedBy', { count })}</span>
                                <Tags items={describePlayback(playback, true)} />
                                <Icon name="down" className={styles.arrow} />
                            </summary>
                            <div className={styles.inheritedFields}>
                                <PlaybackFields
                                    kind={kind}
                                    value={playback}
                                    canBuzz
                                    onChange={(changed) =>
                                        onChange({ ...game, media: { ...game.media, [kind]: changed } })
                                    }
                                />
                            </div>
                        </details>
                    </section>
                );
            })}
        </div>
    );
}
