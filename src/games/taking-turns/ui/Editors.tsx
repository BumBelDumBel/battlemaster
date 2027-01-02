import type { GameEditorProps, RoundEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { Card } from '@/presentation/widgets/Card.tsx';
import { ChoiceField } from '@/presentation/widgets/Choices.tsx';
import { common, type CommonValue } from '@/presentation/widgets/commonValue.ts';
import { TextArea } from '@/presentation/widgets/Fields.tsx';
import { KINDS, type Game, type Kind, type Round } from '../logic/schema.ts';
import styles from './Editor.module.css';
import { KIND_LOOK } from './kindLook.ts';
import { ListEditor } from './ListEditor.tsx';
import { InheritableSettings } from './SettingsFields.tsx';
import { useGameTexts } from './texts.ts';

function KindChoice({ onChange, ...value }: CommonValue<Kind> & { onChange(kind: Kind): void }) {
    const t = useGameTexts();
    return (
        <ChoiceField
            look="tiles"
            label={t('editor.kind')}
            hidesLabel
            {...value}
            options={KINDS.map((kind) => ({
                value: kind,
                label: t(`kinds.${kind}`),
                hint: t(`kindHints.${kind}`),
                ...KIND_LOOK[kind],
            }))}
            onChange={onChange}
        />
    );
}

export function DefaultsEditor({ game, onChange }: GameEditorProps<Game>) {
    const t = useGameTexts();
    return (
        <div className={styles.editor}>
            <Card icon="list" title={t('editor.kindCard')} hint={t('editor.kindHint')}>
                <KindChoice
                    value={game.defaults.kind}
                    isMixed={false}
                    onChange={(kind) => onChange({ ...game, defaults: { kind } })}
                />
            </Card>
        </div>
    );
}

export function RoundEditor({ game, rounds, onChange }: RoundEditorProps<Game, Round>) {
    const t = useGameTexts();
    return (
        <div className={styles.editor}>
            <Card icon="question" title={t('editor.question')}>
                <TextArea
                    name="question"
                    label={t('editor.question')}
                    hidesLabel
                    placeholder={t('editor.questionExample')}
                    {...common(rounds, ({ question }) => question)}
                    onChange={(question) => onChange((round) => ({ ...round, question }))}
                />
            </Card>
            <ListEditor rounds={rounds} onChange={onChange} />
            <Card icon="settings" title={t('editor.settingsCard')} hint={t('editor.settingsHint')}>
                <InheritableSettings game={game} rounds={rounds} onChange={onChange} />
            </Card>
        </div>
    );
}
