import { Switch } from '@/presentation/widgets/Choices.tsx';
import type { AnswerType, Game } from '../logic/schema.ts';
import type { AnswerTypeEditorProps } from './AnswerTypeChoice.tsx';
import { common } from './common.ts';
import styles from './Editor.module.css';
import { EstimationInputEditor } from './EstimationEditor.tsx';
import { InheritableSettings } from './SettingsFields.tsx';

import { useGameTexts } from './texts.ts';

interface AnswerSettingsProps extends AnswerTypeEditorProps {
    /** Points and timer can be inherited from it. */
    game: Game;
}

/** Everything that has a useful default: what players can do, points, and timer. Only for a single type. */
export function AnswerSettings({ game, values, onChange }: AnswerSettingsProps) {
    const estimations = values.filter((value) => value.type === 'estimation');
    return (
        <div className={styles.settings}>
            <BuzzerSwitches values={values} onChange={onChange} />
            {estimations.length > 0 && (
                <EstimationInputEditor
                    values={estimations}
                    onChange={(change) =>
                        onChange((value) => (value.type === 'estimation' ? change(value) : value))
                    }
                />
            )}
            <InheritableSettings game={game} values={values} onChange={onChange} />
        </div>
    );
}

function BuzzerSwitches({ values, onChange }: AnswerTypeEditorProps) {
    const t = useGameTexts();
    const buzzers = values.filter((value) => value.type === 'buzzer');
    if (buzzers.length === 0) return null;
    const openAgain = common(buzzers, (value) => value.openAgain);
    const banned = common(buzzers, (value) => value.bannedAfterWrong);
    const set = (changes: Partial<Extract<AnswerType, { type: 'buzzer' }>>) =>
        onChange((value) => (value.type === 'buzzer' ? { ...value, ...changes } : value));
    const canBuzzAgain = openAgain.value || openAgain.isMixed;
    return (
        <div className={styles.switches}>
            <Switch
                label={t('editor.openAgain')}
                hint={canBuzzAgain ? undefined : t('editor.openAgainOff')}
                checked={openAgain.value}
                isMixed={openAgain.isMixed}
                onChange={(checked) => set({ openAgain: checked })}
            />
            <div className={styles.dependent}>
                <Switch
                    label={t('editor.bannedAfterWrong')}
                    checked={banned.value}
                    isMixed={banned.isMixed}
                    disabled={!canBuzzAgain}
                    onChange={(checked) => set({ bannedAfterWrong: checked })}
                />
            </div>
        </div>
    );
}
