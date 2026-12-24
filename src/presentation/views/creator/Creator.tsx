import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { useStore } from 'zustand';
import type { BattleEditor, SaveOutcome } from '@/application/editing/BattleEditor.ts';
import type { Problem } from '@/application/battle/findProblems.ts';
import { useGameText, useTexts } from '../../i18n/texts.ts';
import { useServices } from '../../state/services.ts';
import { Button } from '../../widgets/Button.tsx';
import { Icon } from '../../widgets/Icon.tsx';
import { Notice } from '../../widgets/Notice.tsx';
import { ConfirmDialog, Popup } from '../../widgets/Popup.tsx';
import { SortableList } from '../../widgets/SortableList.tsx';
import { TopBar } from '../../widgets/TopBar.tsx';
import styles from './Creator.module.css';
import { GameDefaults, GameSettings, RoundPage } from './GamePages.tsx';
import { GeneralSettings } from './GeneralSettings.tsx';
import { findSelectedGame, type SelectedGame, type Selection } from './selection.ts';

interface CreatorProps {
    editor: BattleEditor;
    onLeave(): void;
}

type Dialog =
    { type: 'leave' } | { type: 'addGame' } | { type: 'delete'; text: string; title: string; run(): void };

export function Creator({ editor, onLeave }: CreatorProps) {
    const t = useTexts();
    const gameText = useGameText();
    const { games: modules } = useServices();
    const state = useStore(editor.store);
    const { draft, hasUnsavedChanges, isSaving, problems } = state;

    const [selection, setSelection] = useState<Selection>({ page: 'general' });
    const [dialog, setDialog] = useState<Dialog | null>(null);
    const [lastSave, setLastSave] = useState<SaveOutcome | null>(null);
    const selected = findSelectedGame(draft, selection);

    const save = useCallback(async () => {
        const outcome = await editor.save();
        setLastSave(outcome);
        return outcome;
    }, [editor]);
    useSaveShortcut(() => void save());
    useCloseWarning(hasUnsavedChanges);

    const nameOfGame = (index: number) => {
        const name = draft.games[index]?.game.name.trim();
        return name
            ? t('creator.game', { number: index + 1, name })
            : t('creator.gameUnnamed', { number: index + 1 });
    };

    return (
        <div className={`${styles.creator} bm-creator`}>
            <TopBar
                title={
                    draft.battle.name.trim()
                        ? t('creator.titleOf', { name: draft.battle.name })
                        : t('creator.title')
                }
                onBack={() => (hasUnsavedChanges ? setDialog({ type: 'leave' }) : onLeave())}
            >
                <span
                    className={styles.saveState}
                    data-unsaved={hasUnsavedChanges || undefined}
                    role="status"
                >
                    {isSaving
                        ? t('creator.saving')
                        : hasUnsavedChanges
                          ? t('creator.unsaved')
                          : t('creator.saved')}
                </span>
                <Button
                    look="primary"
                    title={t('creator.saveShortcut')}
                    disabled={isSaving}
                    onClick={() => void save()}
                >
                    {t('common.save')}
                </Button>
            </TopBar>

            <div className={styles.columns}>
                <nav className={styles.games} aria-label={t('creator.title')}>
                    <button
                        type="button"
                        className={styles.tab}
                        aria-label={t('creator.general')}
                        aria-current={!selected || undefined}
                        title={t('creator.general')}
                        onClick={() => setSelection({ page: 'general' })}
                    >
                        <Icon name="settings" />
                    </button>
                    <hr className={styles.divider} />
                    <SortableList
                        label={t('results.games')}
                        items={draft.games}
                        keyOf={({ key }) => key}
                        selectedKey={selected?.entry.key ?? null}
                        hint={t('creator.dragHint')}
                        nameOf={(_, index) => nameOfGame(index)}
                        onSelect={(gameKey) => setSelection({ page: 'settings', gameKey })}
                        onMove={(from, to) => editor.moveGame(from, to)}
                    >
                        {(_, index) => (
                            <>
                                <span className={styles.gameNumber}>{index + 1}</span>
                                <ProblemBadge problems={problems.filter((p) => p.gameIndex === index)} />
                            </>
                        )}
                    </SortableList>
                    <Button
                        aria-label={t('creator.addGame')}
                        title={t('creator.addGame')}
                        onClick={() => setDialog({ type: 'addGame' })}
                    >
                        <Icon name="plus" />
                    </Button>
                </nav>

                {selected ? (
                    <GameColumn
                        editor={editor}
                        selected={selected}
                        selection={selection}
                        problems={problems.filter((p) => p.gameIndex === selected.index)}
                        title={nameOfGame(selected.index)}
                        onSelect={setSelection}
                    />
                ) : (
                    <div className={styles.rounds} />
                )}

                <main className={styles.editor}>
                    {lastSave === 'failed' && <Notice tone="error">{t('creator.saveFailed')}</Notice>}
                    {selected ? (
                        <GamePage
                            editor={editor}
                            state={state}
                            selected={selected}
                            selection={selection}
                            title={nameOfGame(selected.index)}
                            onSelect={setSelection}
                            onDelete={(title, text, run) => setDialog({ type: 'delete', title, text, run })}
                        />
                    ) : (
                        <GeneralSettings editor={editor} state={state} />
                    )}
                </main>
            </div>

            {dialog?.type === 'addGame' && (
                <Popup
                    title={t('creator.chooseType')}
                    onCancel={() => setDialog(null)}
                    actions={<Button onClick={() => setDialog(null)}>{t('common.cancel')}</Button>}
                >
                    {modules.map(({ logic }) => (
                        <div key={logic.type} className={styles.section}>
                            <Button
                                look="primary"
                                onClick={() => {
                                    setSelection({ page: 'settings', gameKey: editor.addGame(logic) });
                                    setDialog(null);
                                }}
                            >
                                {gameText(logic.type, 'name')}
                            </Button>
                            <p className={styles.hint}>{gameText(logic.type, 'description')}</p>
                        </div>
                    ))}
                </Popup>
            )}
            {dialog?.type === 'delete' && (
                <ConfirmDialog
                    title={dialog.title}
                    text={dialog.text}
                    confirmLabel={t('common.delete')}
                    onConfirm={() => {
                        dialog.run();
                        setDialog(null);
                    }}
                    onCancel={() => setDialog(null)}
                />
            )}
            {dialog?.type === 'leave' && (
                <Popup
                    title={t('creator.leaveTitle')}
                    onCancel={() => setDialog(null)}
                    actions={
                        <>
                            <Button onClick={() => setDialog(null)}>{t('common.cancel')}</Button>
                            <Button onClick={onLeave}>{t('creator.discard')}</Button>
                            <Button
                                look="primary"
                                disabled={isSaving}
                                onClick={() => {
                                    void save().then((outcome) => {
                                        if (outcome === 'saved') onLeave();
                                        else setDialog(null);
                                    });
                                }}
                            >
                                {t('common.save')}
                            </Button>
                        </>
                    }
                >
                    <p>{t('creator.leaveText')}</p>
                </Popup>
            )}
        </div>
    );
}

function useSaveShortcut(save: () => void) {
    const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
        if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
        event.preventDefault();
        if (!event.repeat) save();
    });
    useEffect(() => {
        const listener = (event: KeyboardEvent) => onKeyDown(event);
        window.addEventListener('keydown', listener);
        return () => window.removeEventListener('keydown', listener);
    }, []);
}

/** The browser asks before closing the tab. */
function useCloseWarning(isActive: boolean) {
    useEffect(() => {
        if (!isActive) return;
        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [isActive]);
}

/** Marks a game or round that has problems. */
function ProblemBadge({ problems }: { problems: readonly Problem[] }) {
    if (problems.length === 0) return null;
    const severity = problems.some((problem) => problem.severity === 'error') ? 'error' : 'warning';
    return (
        <span className={styles.badge} data-severity={severity} data-testid={`problem-${severity}`}>
            <Icon name="warning" />
        </span>
    );
}

interface GameColumnProps {
    editor: BattleEditor;
    selected: SelectedGame;
    selection: Selection;
    problems: readonly Problem[];
    title: string;
    onSelect(selection: Selection): void;
}

/** The middle column: settings, defaults and rounds of the current game. */
function GameColumn({ editor, selected, selection, problems, title, onSelect }: GameColumnProps) {
    const t = useTexts();
    const { key: gameKey, logic, game, roundKeys } = selected.entry;
    const rounds = logic.getRounds(game);
    const labelOf = (index: number) => logic.roundLabel(rounds[index]);
    return (
        <nav className={styles.rounds} aria-label={title}>
            <h2 className={styles.gameTitle}>{title}</h2>
            {(['settings', 'defaults'] as const).map((page) => (
                <button
                    key={page}
                    type="button"
                    className={styles.tab}
                    aria-current={selection.page === page || undefined}
                    onClick={() => onSelect({ page, gameKey })}
                >
                    <Icon name={page === 'settings' ? 'settings' : 'copy'} />
                    {t(`creator.${page}`)}
                </button>
            ))}
            <hr className={styles.divider} />
            <SortableList
                label={t('creator.rounds')}
                items={roundKeys}
                keyOf={(key) => key}
                selectedKey={selection.page === 'round' ? selection.roundKey : null}
                hint={t('creator.dragHint')}
                nameOf={(_, index) =>
                    `${t('creator.round', { number: index + 1 })}: ${labelOf(index) || t('creator.emptyRound')}`
                }
                onSelect={(roundKey) => onSelect({ page: 'round', gameKey, roundKey })}
                onMove={(from, to) => editor.moveRound(gameKey, from, to)}
            >
                {(_, index) => (
                    <>
                        <span className={styles.roundNumber}>{index + 1}</span>
                        <span className={styles.roundName} data-empty={!labelOf(index) || undefined}>
                            {labelOf(index) || t('creator.emptyRound')}
                        </span>
                        <ProblemBadge problems={problems.filter((p) => p.roundIndex === index)} />
                    </>
                )}
            </SortableList>
            <div className={styles.listActions}>
                <Button
                    icon="plus"
                    onClick={() => onSelect({ page: 'round', gameKey, roundKey: editor.addRound(gameKey) })}
                >
                    {t('creator.addRound')}
                </Button>
                <Button
                    icon="shuffle"
                    disabled={rounds.length < 2}
                    onClick={() => editor.shuffleRounds(gameKey)}
                >
                    {t('creator.shuffle')}
                </Button>
            </div>
        </nav>
    );
}

interface GamePageProps extends Omit<GameColumnProps, 'problems'> {
    state: ReturnType<BattleEditor['store']['getState']>;
    onDelete(title: string, text: string, run: () => void): void;
}

/** The right side for everything that belongs to a game. */
function GamePage({ editor, state, selected, selection, title, onSelect, onDelete }: GamePageProps) {
    const t = useTexts();
    const { key: gameKey, roundKeys, logic, game } = selected.entry;
    const common = { editor, state, selected };

    if (selection.page === 'defaults') return <GameDefaults {...common} />;

    if (selection.page === 'round' && roundKeys.includes(selection.roundKey)) {
        const { roundKey } = selection;
        const index = roundKeys.indexOf(roundKey);
        const label = logic.roundLabel(logic.getRounds(game)[index]);
        return (
            <RoundPage
                {...common}
                roundKey={roundKey}
                onDuplicate={() =>
                    onSelect({ page: 'round', gameKey, roundKey: editor.duplicateRound(gameKey, roundKey) })
                }
                onDelete={() =>
                    onDelete(
                        t('creator.deleteRoundQuestion'),
                        t('creator.deleteRoundText', {
                            name: label || t('creator.round', { number: index + 1 }),
                        }),
                        () => {
                            const neighbor = roundKeys[index + 1] ?? roundKeys[index - 1];
                            onSelect(
                                neighbor === undefined
                                    ? { page: 'settings', gameKey }
                                    : { page: 'round', gameKey, roundKey: neighbor },
                            );
                            editor.deleteRound(gameKey, roundKey);
                        },
                    )
                }
            />
        );
    }

    return (
        <GameSettings
            {...common}
            onDuplicate={() => onSelect({ page: 'settings', gameKey: editor.duplicateGame(gameKey) })}
            onDelete={() =>
                onDelete(
                    t('creator.deleteGameQuestion'),
                    t('creator.deleteGameText', { name: title }),
                    () => {
                        editor.deleteGame(gameKey);
                        onSelect({ page: 'general' });
                    },
                )
            }
        />
    );
}
