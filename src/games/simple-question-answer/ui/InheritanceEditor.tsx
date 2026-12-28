import type { GameEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { Tags } from '@/presentation/widgets/Choices.tsx';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { DEFAULT_ANSWER_TYPES } from '../logic/editing.ts';
import type { Game } from '../logic/schema.ts';
import { inheritedSettings, type AnswerTypeName, type Settings } from '../logic/settings.ts';
import { ANSWER_TYPE_LOOK } from './answerTypeLook.ts';
import styles from './Editor.module.css';
import { PointsFields, TimerFields, useSettingTags } from './SettingsFields.tsx';
import { useGameTexts } from './texts.ts';

/** Points and timers for all rounds that do not have their own. The types that are used come first. */
export function InheritanceEditor({ game, onChange }: GameEditorProps<Game>) {
    const t = useGameTexts();
    const describe = useSettingTags();
    const countOf = (type: AnswerTypeName) =>
        game.rounds.filter(({ answerType }) => answerType.type === type).length;
    const types = Object.keys(DEFAULT_ANSWER_TYPES) as AnswerTypeName[];
    // Editing does not change which types are used, so nothing moves meanwhile.
    const sorted = types.toSorted((a, b) => Number(countOf(b) > 0) - Number(countOf(a) > 0));
    const change = (type: AnswerTypeName, changes: Partial<Settings>) => {
        // Points and timer always belong to the type, but the compiler cannot know that.
        const inheritance = {
            ...game.inheritance,
            [type]: { ...game.inheritance?.[type], ...changes },
        };
        onChange({ ...game, inheritance });
    };
    return (
        <div className={styles.inheritance}>
            {sorted.map((type) => {
                const { points, timer } = inheritedSettings(game, type);
                const { icon, color } = ANSWER_TYPE_LOOK[type];
                const count = countOf(type);
                return (
                    <section key={type} aria-label={t(`answerTypes.${type}`)}>
                        <details className={styles.inherited} open={count > 0}>
                            <summary>
                                <span className={styles.typeIcon} style={{ color }}>
                                    <Icon name={icon} />
                                </span>
                                <h3>{t(`answerTypes.${type}`)}</h3>
                                <span className={styles.usage}>{t('settings.usedBy', { count })}</span>
                                <Tags items={[...describe.points(points), ...describe.timer(timer)]} />
                                <Icon name="down" className={styles.arrow} />
                            </summary>
                            <div className={styles.inheritedFields}>
                                <h4>
                                    <Icon name="star" />
                                    {t('settings.points')}
                                </h4>
                                <PointsFields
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
                                    values={[timer]}
                                    onChange={(changeTimer) => change(type, { timer: changeTimer(timer) })}
                                />
                            </div>
                        </details>
                    </section>
                );
            })}
        </div>
    );
}
