import { useMemo, type ReactNode } from 'react';
import { regularRoundCount, type LoadedGame } from '@/application/battle/loadBattle.ts';
import type { BattleEditor } from '@/application/editing/BattleEditor.ts';
import type { AppTexts } from '../../i18n/en.ts';
import { useTexts, type Translate } from '../../i18n/texts.ts';
import { useGameModule } from '../../state/services.ts';
import { useAutomaticRules } from '../../state/useGameRules.ts';
import { IconButton } from '../../widgets/Button.tsx';
import { Card } from '../../widgets/Card.tsx';
import { Switch } from '../../widgets/Choices.tsx';
import { TextArea, TextField } from '../../widgets/Fields.tsx';
import { MediaField } from '../../widgets/MediaField.tsx';
import { ProblemArea } from '../../widgets/ProblemArea.tsx';
import { createMediaImporter } from './createMediaImporter.ts';
import styles from './Creator.module.css';
import type { SelectedGame } from './selection.ts';
import { SkinEditor } from './SkinEditor.tsx';
import { WinConditionEditor } from './WinConditionEditor.tsx';

interface GamePageProps {
    editor: BattleEditor;
    selected: SelectedGame;
}

interface PageProps {
    title: string;
    /** Shown behind the title. */
    titleField?: ReactNode;
    actions?: ReactNode;
    /** What the page is for. */
    hint?: string;
    children: ReactNode;
}

function useGameMedia(editor: BattleEditor, gameKey: string) {
    return useMemo(() => createMediaImporter(editor, { type: 'game', key: gameKey }), [editor, gameKey]);
}

function Page({ title, titleField, actions, hint, children }: PageProps) {
    return (
        <>
            <header className={styles.header}>
                <h2>{title}</h2>
                {titleField && <div className={styles.titleField}>{titleField}</div>}
                {actions && <div className={styles.pageActions}>{actions}</div>}
            </header>
            {hint && <p className={styles.pageHint}>{hint}</p>}
            <section className={styles.section}>{children}</section>
        </>
    );
}

interface GameSettingsProps extends GamePageProps {
    onDuplicate(): void;
    onDelete(): void;
}

export function GameSettings({ editor, selected, onDuplicate, onDelete }: GameSettingsProps) {
    const t = useTexts();
    const { entry, index, isTiebreaker } = selected;
    const { game, key, logic } = entry;
    const SettingsEditor = useGameModule(logic.type)?.ui.SettingsEditor;
    const automaticRules = useAutomaticRules(entry);
    const media = useGameMedia(editor, key);
    const showsRules = game.showRules ?? false;
    const setBackground = (background: string | undefined) => {
        // The game might have been changed while the picture was imported.
        const current = editor.store.getState().draft.games.find((other) => other.key === key);
        if (!current) return;
        const { assets: _old, ...others } = current.game;
        editor.updateGame(key, background === undefined ? others : { ...others, assets: { background } });
    };
    return (
        <Page
            title={
                isTiebreaker
                    ? t('creator.tiebreakerGameUnnamed')
                    : t('creator.gameUnnamed', { number: index + 1 })
            }
            actions={
                <>
                    <IconButton icon="duplicate" label={t('creator.duplicateGame')} onClick={onDuplicate} />
                    <IconButton
                        icon="delete"
                        className={styles.danger}
                        label={t('creator.deleteGame')}
                        onClick={onDelete}
                    />
                </>
            }
        >
            <Card icon="trophy" title={t('creator.basics')}>
                <TextField
                    label={t('creator.name')}
                    name="name"
                    value={game.name}
                    onChange={(name) => editor.updateGame(key, { ...game, name })}
                />
                <WinConditionEditor
                    of="game"
                    value={game.winCondition}
                    onChange={(winCondition) => editor.updateGame(key, { ...game, winCondition })}
                />
                <Switch
                    label={t('creator.negativePoints')}
                    hints={{ on: t('creator.negativePointsOn'), off: t('creator.negativePointsOff') }}
                    checked={game.negativePoints ?? false}
                    onChange={(negativePoints) => editor.updateGame(key, { ...game, negativePoints })}
                />
                <ProblemArea name="rounds" />
            </Card>
            {SettingsEditor && (
                <SettingsEditor game={game} onChange={(changed) => editor.updateGame(key, changed)} />
            )}
            <Card icon="list" title={t('creator.rulesCard')}>
                <Switch
                    label={t('creator.showRules')}
                    hints={{ on: t('creator.showRulesOn'), off: t('creator.showRulesOff') }}
                    checked={showsRules}
                    onChange={(showRules) => editor.updateGame(key, { ...game, showRules })}
                />
                <TextArea
                    label={t('creator.rules')}
                    hint={t('creator.rulesHint')}
                    disabled={!showsRules}
                    value={game.rules ?? ''}
                    placeholder={automaticRules.join('\n')}
                    onChange={(rules) => {
                        const { rules: _old, ...others } = game;
                        editor.updateGame(key, rules === '' ? others : { ...others, rules });
                    }}
                />
            </Card>
            <SkinEditor
                key={key}
                editor={editor}
                target={{ type: 'game', key }}
                skinCss={entry.skinCss}
                assets={entry.assets}
            >
                <MediaField
                    kind="image"
                    accepts="image"
                    label={t('creator.gameBackground')}
                    path={game.assets?.background}
                    media={media}
                    onChange={({ path }) => setBackground(path)}
                    onRemove={() => setBackground(undefined)}
                />
            </SkinEditor>
            <Card icon="trophy" title={t('creator.tieCard')}>
                <Switch
                    label={t('creator.isTiebreaker')}
                    hint={t('creator.isTiebreakerGameHint')}
                    checked={isTiebreaker}
                    onChange={(checked) => editor.moveGame(key, checked)}
                />
            </Card>
        </Page>
    );
}

export function GameDefaults({ editor, selected }: GamePageProps) {
    const t = useTexts();
    const { game, key, logic } = selected.entry;
    const { DefaultsEditor, RoundsFromMedia } = useGameModule(logic.type)?.ui ?? {};
    const media = useGameMedia(editor, key);
    return (
        <Page title={t('creator.defaults')} hint={t('creator.defaultsHint')}>
            {DefaultsEditor && (
                <DefaultsEditor game={game} onChange={(changed) => editor.updateGame(key, changed)} />
            )}
            {RoundsFromMedia && (
                <RoundsFromMedia
                    game={game}
                    media={media}
                    onCreate={(rounds) => editor.addRounds(key, rounds)}
                />
            )}
        </Page>
    );
}

export function GameInheritance({ editor, selected }: GamePageProps) {
    const t = useTexts();
    const { game, key, logic } = selected.entry;
    const media = useGameMedia(editor, key);
    const InheritanceEditor = useGameModule(logic.type)?.ui.InheritanceEditor;
    return (
        <Page title={t('creator.inheritance')} hint={t('creator.inheritanceHint')}>
            {InheritanceEditor && (
                <InheritanceEditor
                    game={game}
                    assets={media}
                    onChange={(changed) => editor.updateGame(key, changed)}
                />
            )}
        </Page>
    );
}

/** Everything that several rounds share. */
export function GamePool({ editor, selected }: GamePageProps) {
    const t = useTexts();
    const { game, key, logic } = selected.entry;
    const media = useGameMedia(editor, key);
    const PoolEditor = useGameModule(logic.type)?.ui.PoolEditor;
    return (
        <Page title={t('creator.pool')} hint={t('creator.poolHint')}>
            {PoolEditor && (
                <PoolEditor
                    game={game}
                    media={media}
                    onChange={(change) => {
                        const current = editor.store
                            .getState()
                            .draft.games.find((other) => other.key === key);
                        if (current) editor.updateGame(key, change(current.game));
                    }}
                />
            )}
        </Page>
    );
}

/** "Round 3" or "Tiebreaker 1". */
export function roundTitle(t: Translate<AppTexts>, entry: LoadedGame, index: number): string {
    const tiebreakerIndex = index - regularRoundCount(entry);
    return tiebreakerIndex >= 0
        ? t('creator.tiebreaker', { number: tiebreakerIndex + 1 })
        : t('creator.round', { number: index + 1 });
}

interface RoundPageProps extends GamePageProps {
    /** Several rounds are edited together. */
    roundKeys: readonly string[];
    onDuplicate(): void;
    onDelete(): void;
}

export function RoundPage({ editor, selected, roundKeys, onDuplicate, onDelete }: RoundPageProps) {
    const t = useTexts();
    const { key: gameKey, logic, game, roundKeys: allKeys } = selected.entry;
    const { RoundEditor, RoundNameEditor } = useGameModule(logic.type)?.ui ?? {};
    const media = useGameMedia(editor, gameKey);

    const indices = roundKeys.map((key) => allKeys.indexOf(key));
    const allRounds = logic.getRounds(game);
    const rounds = indices.map((index) => allRounds[index]);
    const count = rounds.length;
    // Moving the rounds must not restart the editor.
    const editorKey = roundKeys.toSorted().join();
    const regularKeys = allKeys.slice(0, regularRoundCount(selected.entry));
    const tiebreakers = roundKeys.filter((key) => !regularKeys.includes(key));
    const changeRounds = (change: (round: unknown) => unknown) =>
        editor.updateRounds(gameKey, roundKeys, change);

    return (
        <Page
            title={
                count === 1
                    ? roundTitle(t, selected.entry, indices[0] ?? 0)
                    : t('creator.selectedRounds', { count })
            }
            titleField={RoundNameEditor && <RoundNameEditor rounds={rounds} onChange={changeRounds} />}
            actions={
                <>
                    <IconButton
                        icon="duplicate"
                        label={t('creator.duplicateRound', { count })}
                        onClick={onDuplicate}
                    />
                    <IconButton
                        icon="delete"
                        className={styles.danger}
                        label={t('creator.deleteRound', { count })}
                        onClick={onDelete}
                    />
                </>
            }
        >
            {RoundEditor && (
                <RoundEditor
                    key={editorKey}
                    game={game}
                    rounds={rounds}
                    onChange={changeRounds}
                    media={media}
                />
            )}
            <Card icon="trophy" title={t('creator.tieCard')}>
                <Switch
                    label={t('creator.isTiebreaker')}
                    hint={t('creator.isTiebreakerHint')}
                    checked={tiebreakers.length > 0}
                    isMixed={tiebreakers.length > 0 && tiebreakers.length < count}
                    onChange={(isTiebreaker) => {
                        // The others are already in the right section, and keep their place.
                        const moved = roundKeys.filter((key) => tiebreakers.includes(key) !== isTiebreaker);
                        editor.moveRounds(gameKey, moved, isTiebreaker);
                    }}
                />
            </Card>
        </Page>
    );
}
