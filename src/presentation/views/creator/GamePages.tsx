import { useMemo, type ReactNode } from 'react';
import type { BattleEditor, EditorState } from '@/application/editing/BattleEditor.ts';
import type { Problem } from '@/application/battle/findProblems.ts';
import type { MediaImporter } from '../../gameModules/gameUi.ts';
import { useTexts } from '../../i18n/texts.ts';
import { useGameModule } from '../../state/services.ts';
import { Button } from '../../widgets/Button.tsx';
import { TextField } from '../../widgets/Fields.tsx';
import { Notice } from '../../widgets/Notice.tsx';
import { ProblemList } from '../ProblemList.tsx';
import styles from './Creator.module.css';
import type { SelectedGame } from './selection.ts';
import { WinConditionEditor } from './WinConditionEditor.tsx';

interface GamePageProps {
    editor: BattleEditor;
    state: EditorState;
    selected: SelectedGame;
}

interface PageProps {
    title: string;
    problems?: readonly Problem[];
    actions?: ReactNode;
    children: ReactNode;
}

function Page({ title, problems = [], actions, children }: PageProps) {
    return (
        <>
            <header className={styles.header}>
                <h2>{title}</h2>
                <div className={styles.buttons}>{actions}</div>
            </header>
            {problems.length > 0 && (
                <Notice tone={problems.some(({ severity }) => severity === 'error') ? 'error' : 'warning'}>
                    <ProblemList problems={problems} />
                </Notice>
            )}
            <section className={styles.section}>{children}</section>
        </>
    );
}

interface GameSettingsProps extends GamePageProps {
    onDuplicate(): void;
    onDelete(): void;
}

export function GameSettings({ editor, state, selected, onDuplicate, onDelete }: GameSettingsProps) {
    const t = useTexts();
    const { entry, index } = selected;
    const { game, key, logic } = entry;
    const SettingsEditor = useGameModule(logic.type)?.ui.SettingsEditor;
    const problems = state.problems.filter((p) => p.gameIndex === index && p.roundIndex === null);
    return (
        <Page
            title={t('creator.gameUnnamed', { number: index + 1 })}
            problems={problems}
            actions={
                <>
                    <Button icon="duplicate" onClick={onDuplicate}>
                        {t('creator.duplicateGame')}
                    </Button>
                    <Button icon="delete" onClick={onDelete}>
                        {t('creator.deleteGame')}
                    </Button>
                </>
            }
        >
            <TextField
                label={t('creator.name')}
                value={game.name}
                onChange={(name) => editor.updateGame(key, { ...game, name })}
            />
            <WinConditionEditor
                of="game"
                value={game.winCondition}
                onChange={(winCondition) => editor.updateGame(key, { ...game, winCondition })}
            />
            {SettingsEditor && (
                <SettingsEditor game={game} onChange={(changed) => editor.updateGame(key, changed)} />
            )}
        </Page>
    );
}

export function GameDefaults({ editor, selected }: GamePageProps) {
    const t = useTexts();
    const { game, key, logic } = selected.entry;
    const DefaultsEditor = useGameModule(logic.type)?.ui.DefaultsEditor;
    return (
        <Page title={t('creator.defaults')}>
            <p className={styles.hint}>{t('creator.defaultsHint')}</p>
            {DefaultsEditor && (
                <DefaultsEditor game={game} onChange={(changed) => editor.updateGame(key, changed)} />
            )}
        </Page>
    );
}

interface RoundPageProps extends GamePageProps {
    roundKey: string;
    onDuplicate(): void;
    onDelete(): void;
}

export function RoundPage({ editor, state, selected, roundKey, onDuplicate, onDelete }: RoundPageProps) {
    const t = useTexts();
    const { entry, index } = selected;
    const { key: gameKey, logic, game, roundKeys } = entry;
    const RoundEditor = useGameModule(logic.type)?.ui.RoundEditor;
    const roundIndex = roundKeys.indexOf(roundKey);

    const media: MediaImporter = useMemo(
        () => ({
            importFile: (kind) => editor.importMedia(kind, { type: 'game', key: gameKey }),
            load: (path) => {
                const current = editor.store.getState().draft.games.find(({ key }) => key === gameKey);
                const asset = current?.assets.get(path);
                return asset ? Promise.resolve(asset) : Promise.reject(new Error(`${path} is missing`));
            },
        }),
        [editor, gameKey],
    );

    return (
        <Page
            title={t('creator.round', { number: roundIndex + 1 })}
            problems={state.problems.filter((p) => p.gameIndex === index && p.roundIndex === roundIndex)}
            actions={
                <>
                    <Button icon="duplicate" onClick={onDuplicate}>
                        {t('creator.duplicateRound')}
                    </Button>
                    <Button icon="delete" onClick={onDelete}>
                        {t('creator.deleteRound')}
                    </Button>
                </>
            }
        >
            {RoundEditor && (
                <RoundEditor
                    key={roundKey}
                    round={logic.getRounds(game)[roundIndex]}
                    onChange={(round) => editor.updateRound(gameKey, roundKey, round)}
                    media={media}
                />
            )}
        </Page>
    );
}
