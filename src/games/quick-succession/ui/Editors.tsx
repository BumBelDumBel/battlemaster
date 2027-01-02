import type { GameEditorProps, RoundEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { Card } from '@/presentation/widgets/Card.tsx';
import { ChoiceField } from '@/presentation/widgets/Choices.tsx';
import { common, type CommonValue } from '@/presentation/widgets/commonValue.ts';
import { MixedItems } from '@/presentation/widgets/ItemsEditor.tsx';
import { changeKind } from '../logic/editing.ts';
import { KINDS, type Game, type Kind, type Round, type RoundOf } from '../logic/schema.ts';
import styles from './Editor.module.css';
import { KIND_LOOK } from './kindLook.ts';
import { RapidEditor } from './RapidEditor.tsx';
import { LiarEditor } from './LiarEditor.tsx';
import { HigherLowerEditor } from './HigherLowerEditor.tsx';
import { HigherLowerSettingsFields, LiarSettingsFields, RapidSettingsFields } from './SettingsFields.tsx';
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

/** What is different between the kinds. Rounds of different kinds have nothing in common. */
function ContentEditor({ game, rounds, onChange, media }: RoundEditorProps<Game, Round>) {
    const t = useGameTexts();
    const kind = common(rounds, (round) => round.kind);
    if (kind.isMixed) return <MixedItems text={t('editor.differentKinds')} />;
    /** Every kind has its own fields, and all of these rounds have the same kind. */
    const of = <K extends Kind>(own: K) => ({
        game,
        rounds: rounds.filter((round): round is RoundOf<K> => round.kind === own),
        onChange: (change: (round: RoundOf<K>) => RoundOf<K>) =>
            onChange((round) => (round.kind === own ? change(round as RoundOf<K>) : round)),
        media,
    });
    return (
        <>
            {kind.value === 'rapid' && <RapidEditor {...of('rapid')} />}
            {kind.value === 'liar' && <LiarEditor {...of('liar')} />}
            {kind.value === 'higherLower' && <HigherLowerEditor {...of('higherLower')} />}
            <Card icon="settings" title={t('editor.settingsCard')} hint={t('editor.settingsHint')}>
                {kind.value === 'rapid' && <RapidSettingsFields {...of('rapid')} />}
                {kind.value === 'liar' && <LiarSettingsFields {...of('liar')} />}
                {kind.value === 'higherLower' && <HigherLowerSettingsFields {...of('higherLower')} />}
            </Card>
        </>
    );
}
