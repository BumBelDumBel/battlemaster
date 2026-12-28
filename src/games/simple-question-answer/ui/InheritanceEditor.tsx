import type { GameEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { DEFAULT_ANSWER_TYPES } from '../logic/editing.ts';
import type { Game } from '../logic/schema.ts';
import { inheritedSettings, type AnswerTypeName, type Settings } from '../logic/settings.ts';
import styles from './Editor.module.css';
import { PointsFields, TimerFields } from './SettingsFields.tsx';
import { useGameTexts } from './texts.ts';

/** Points and timers for all rounds that do not have their own. */
export function InheritanceEditor({ game, onChange }: GameEditorProps<Game>) {
    const t = useGameTexts();
    const change = (type: AnswerTypeName, changes: Partial<Settings>) => {
        // Points and timer always belong to the type, but the compiler cannot know that.
        const inheritance = {
            ...game.inheritance,
            [type]: { ...game.inheritance?.[type], ...changes },
        };
        onChange({ ...game, inheritance });
    };
    return (
        <div className={styles.editor}>
            {(Object.keys(DEFAULT_ANSWER_TYPES) as AnswerTypeName[]).map((type) => {
                const { points, timer } = inheritedSettings(game, type);
                return (
                    <section key={type} className={styles.inherited} aria-label={t(`answerTypes.${type}`)}>
                        <h3>{t(`answerTypes.${type}`)}</h3>
                        <PointsFields
                            values={[points]}
                            onChange={(changePoints) => change(type, { points: changePoints(points) })}
                        />
                        <TimerFields
                            values={[timer]}
                            onChange={(changeTimer) => change(type, { timer: changeTimer(timer) })}
                        />
                    </section>
                );
            })}
        </div>
    );
}
