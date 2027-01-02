import type { GameEditorProps, RoundEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { Card } from '@/presentation/widgets/Card.tsx';
import { ChoiceField } from '@/presentation/widgets/Choices.tsx';
import { common, type CommonValue } from '@/presentation/widgets/commonValue.ts';
import { changeKind } from '../logic/editing.ts';
import { KINDS, type Game, type Kind, type Round } from '../logic/schema.ts';
import styles from './Editor.module.css';
import { KIND_LOOK } from './kindLook.ts';
import { LiarEditor } from './LiarEditor.tsx';
import { LiarSettingsFields } from './SettingsFields.tsx';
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
            <Card icon="list" title={t('editor.kind')} hint={t('editor.kindHint')}>
                <KindChoice
                    value={game.defaults.kind}
                    isMixed={false}
                    onChange={(kind) => onChange({ ...game, defaults: { kind } })}
                />
            </Card>
        </div>
    );
}

export function RoundEditor(props: RoundEditorProps<Game, Round>) {
    const { rounds, onChange } = props;
    const t = useGameTexts();
    return (
        <div className={styles.editor}>
            <Card icon="list" title={t('editor.kind')}>
                <KindChoice
                    {...common(rounds, ({ kind }) => kind)}
                    onChange={(kind) => onChange((round) => changeKind(round, kind))}
                />
            </Card>
            <ContentEditor {...props} />
        </div>
    );
}

/** What is different between the kinds. */
function ContentEditor({ game, rounds, onChange, media }: RoundEditorProps<Game, Round>) {
    const t = useGameTexts();
    return (
        <>
            <LiarEditor rounds={rounds} onChange={onChange} media={media} />
            <Card icon="settings" title={t('editor.settingsCard')} hint={t('editor.settingsHint')}>
                <LiarSettingsFields game={game} rounds={rounds} onChange={onChange} />
            </Card>
        </>
    );
}
