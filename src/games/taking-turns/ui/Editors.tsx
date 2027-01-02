import type { GameEditorProps, MediaImporter, RoundEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { Card } from '@/presentation/widgets/Card.tsx';
import { ChoiceField } from '@/presentation/widgets/Choices.tsx';
import { common, type CommonValue } from '@/presentation/widgets/commonValue.ts';
import { TextArea } from '@/presentation/widgets/Fields.tsx';
import { MixedItems } from '@/presentation/widgets/ItemsEditor.tsx';
import { changeKind } from '../logic/editing.ts';
import { KINDS, type Game, type Kind, type Round } from '../logic/schema.ts';
import styles from './Editor.module.css';
import { KIND_LOOK } from './kindLook.ts';
import { ListEditor } from './ListEditor.tsx';
import { MatchEditor } from './MatchEditor.tsx';
import { InheritableSettings } from './SettingsFields.tsx';
import { SortEditor } from './SortEditor.tsx';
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

export function RoundEditor({ game, rounds, onChange, media }: RoundEditorProps<Game, Round>) {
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
                <KindChoice
                    {...common(rounds, ({ kind }) => kind)}
                    onChange={(kind) => onChange((round) => changeKind(round, kind))}
                />
            </Card>
            <ContentEditor rounds={rounds} onChange={onChange} media={media} />
            <Card icon="settings" title={t('editor.settingsCard')} hint={t('editor.settingsHint')}>
                <InheritableSettings game={game} rounds={rounds} onChange={onChange} />
            </Card>
        </div>
    );
}

interface ContentEditorProps {
    rounds: readonly Round[];
    onChange(change: (round: Round) => Round): void;
    media: MediaImporter;
}

/** What is different between the kinds. */
function ContentEditor({ rounds, onChange, media }: ContentEditorProps) {
    const t = useGameTexts();
    const sorts = rounds.filter((round) => round.kind === 'sort');
    if (sorts.length === rounds.length) {
        return (
            <SortEditor
                rounds={sorts}
                media={media}
                onChange={(change) => onChange((round) => (round.kind === 'sort' ? change(round) : round))}
            />
        );
    }
    const lists = rounds.filter((round) => round.kind === 'list');
    if (lists.length === rounds.length) {
        return (
            <ListEditor
                rounds={lists}
                onChange={(change) => onChange((round) => (round.kind === 'list' ? change(round) : round))}
            />
        );
    }
    const matches = rounds.filter((round) => round.kind === 'match');
    if (matches.length === rounds.length) {
        return (
            <MatchEditor
                rounds={matches}
                media={media}
                onChange={(change) => onChange((round) => (round.kind === 'match' ? change(round) : round))}
            />
        );
    }
    return <MixedItems text={t('editor.differentKinds')} />;
}
