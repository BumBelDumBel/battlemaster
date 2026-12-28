import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { BattleEditor, SaveOutcome } from '@/application/editing/BattleEditor.ts';
import { regularRoundCount } from '@/application/battle/loadBattle.ts';
import type { Problem } from '@/application/battle/findProblems.ts';
import type { RoundLook } from '../../gameModules/gameUi.ts';
import { useGameText, useTexts } from '../../i18n/texts.ts';
import type { Draft } from '@/application/editing/draft.ts';
import type { ChangedPlace } from '@/application/editing/findChangedPlace.ts';
import { FieldProblemsContext, type FieldProblems } from '../../state/fieldProblems.ts';
import { useGameModule, useServices } from '../../state/services.ts';
import { Button, IconButton } from '../../widgets/Button.tsx';
import { Icon } from '../../widgets/Icon.tsx';
import { Notice } from '../../widgets/Notice.tsx';
import { Popup } from '../../widgets/Popup.tsx';
import { ProblemMessages } from '../../widgets/ProblemArea.tsx';
import { SortableSections, type Position } from '../../widgets/SortableList.tsx';
import { TopBar } from '../../widgets/TopBar.tsx';
import { Errors, Overview } from './BattlePages.tsx';
import styles from './Creator.module.css';
import { DeleteDialog } from './DeleteDialog.tsx';
import { GameDefaults, GameInheritance, GameSettings, RoundPage, roundTitle } from './GamePages.tsx';
import { GeneralSettings } from './GeneralSettings.tsx';
import { focusField, pageId, placeOf } from './problemPlaces.ts';
import {
    existingSelection,
    findSelectedGame,
    selectAllRounds,
    selectRounds,
    type SelectedGame,
    type Selection,
} from './selection.ts';
import { useFieldProblemsOf } from './useFieldProblemsOf.ts';

const BATTLE_PAGES = [
    { page: 'general', icon: 'settings' },
    { page: 'overview', icon: 'table' },
    { page: 'errors', icon: 'warning' },
] as const;

const GAME_PAGE_ICONS = { settings: 'settings', defaults: 'copy', inheritance: 'inherit' } as const;

interface CreatorProps {
    editor: BattleEditor;
    onLeave(): void;
}

interface Deletion {
    of: 'game' | 'round';
    title: string;
    text: string;
    run(): void;
}

type Dialog = { type: 'leave' } | { type: 'addGame' } | ({ type: 'delete' } & Deletion);

export function Creator({ editor, onLeave }: CreatorProps) {
    const t = useTexts();
    const gameText = useGameText();
    const { games: modules } = useServices();
    const state = useStore(editor.store);
    const { draft, hasUnsavedChanges, isSaving, problems, canUndo, canRedo } = state;

    const [chosen, setChosen] = useState<Selection>({ page: 'general' });
    const selection = existingSelection(draft, chosen);
    const selected = findSelectedGame(draft, selection);

    // A new battle has no saved state yet.
    const [isNew] = useState(hasUnsavedChanges);
    const { fieldsOf, rememberPage } = useFieldProblemsOf(draft, problems, isNew);
    const setSelection = (next: Selection) => {
        if (pageId(next) !== pageId(selection)) rememberPage(selection);
        setChosen(next);
    };

    const main = useRef<HTMLElement>(null);
    /** An object, so that the same field can be focused again. */
    const [fieldToFocus, setFieldToFocus] = useState<{ name: string } | null>(null);
    useEffect(() => {
        if (main.current && fieldToFocus) focusField(main.current, fieldToFocus.name);
    }, [fieldToFocus]);

    const [silenced, setSilenced] = useState<readonly Deletion['of'][]>([]);
    const [dialog, setDialog] = useState<Dialog | null>(null);
    const [lastSave, setLastSave] = useState<SaveOutcome | null>(null);

    const save = useCallback(async () => {
        const outcome = await editor.save();
        setLastSave(outcome);
        return outcome;
    }, [editor]);
    /** Editors remember what is being typed, so they have to start again after undoing something. */
    const [revision, setRevision] = useState(0);
    const showChange = (place: ChangedPlace | null) => {
        if (!place) return;
        const next = pageOf(place, selection);
        const focused = document.activeElement?.closest<HTMLElement>('[data-field]')?.dataset.field;
        if (focused !== undefined && pageId(next) === pageId(selection)) setFieldToFocus({ name: focused });
        setSelection(next);
        setRevision((current) => current + 1);
    };
    const undo = () => showChange(editor.undo());
    const redo = () => showChange(editor.redo());
    const selectAll = () => {
        if (!selected) return;
        const { entry } = selected;
        const current = selection.page === 'round' ? selection.roundKeys : [];
        const roundKeys = selectAllRounds(entry.roundKeys, regularRoundCount(entry), current);
        if (roundKeys.length > 0) setSelection({ page: 'round', gameKey: entry.key, roundKeys });
    };
    useShortcuts({ save: () => void save(), undo, redo, selectAll });
    useCloseWarning(hasUnsavedChanges);
    useIgnoredDrops();

    const showProblem = (problem: Problem) => {
        const place = placeOf(problem, draft);
        rememberPage(place);
        setSelection(place);
        setFieldToFocus({ name: problem.field });
    };

    const requestDeletion = (deletion: Deletion) => {
        if (silenced.includes(deletion.of)) deletion.run();
        else setDialog({ type: 'delete', ...deletion });
    };

    const regularGameCount = draft.games.length - draft.battle.tiebreakerCount;
    const indexOfGame = ({ section, index }: Position) => index + (section === 1 ? regularGameCount : 0);
    /** The names of the games are shown while the mouse is over them. The rounds make room for them. */
    const [showsGameNames, setShowsGameNames] = useState(false);
    const nameOfGame = (index: number) => {
        const name = draft.games[index]?.game.name.trim();
        if (index >= regularGameCount) {
            return name ? t('creator.tiebreakerGame', { name }) : t('creator.tiebreakerGameUnnamed');
        }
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
                <IconButton icon="undo" label={t('creator.undo')} disabled={!canUndo} onClick={undo} />
                <IconButton icon="redo" label={t('creator.redo')} disabled={!canRedo} onClick={redo} />
                <Button
                    look="primary"
                    title={t('creator.saveShortcut')}
                    disabled={isSaving}
                    onClick={() => void save()}
                >
                    {t('common.save')}
                </Button>
            </TopBar>

            <div className={styles.columns} data-game-names={showsGameNames || undefined}>
                <nav
                    className={styles.games}
                    aria-label={t('creator.title')}
                    onMouseEnter={() => setShowsGameNames(true)}
                    onMouseLeave={() => setShowsGameNames(false)}
                    onClick={() => setShowsGameNames(false)}
                >
                    <button
                        type="button"
                        className={styles.tab}
                        aria-label={t('creator.generalSettings')}
                        aria-current={!selected || undefined}
                        title={t('creator.generalSettings')}
                        onClick={() => setSelection({ page: 'general' })}
                    >
                        <Icon name="settings" />
                        <span className={styles.gameName}>{t('creator.generalSettings')}</span>
                        <ProblemBadge problems={problems.filter((p) => !('gameKey' in placeOf(p, draft)))} />
                    </button>
                    <hr className={styles.divider} />
                    <SortableSections
                        sections={[
                            {
                                label: t('results.games'),
                                items: draft.games.slice(0, regularGameCount),
                                emptyHint:
                                    draft.battle.tiebreakerCount > 0 ? t('creator.gamesEmpty') : undefined,
                                footer: (
                                    <Button
                                        icon="plus"
                                        aria-label={t('creator.addGame')}
                                        title={t('creator.addGame')}
                                        onClick={() => setDialog({ type: 'addGame' })}
                                    >
                                        <span className={styles.gameName}>{t('creator.addGame')}</span>
                                    </Button>
                                ),
                            },
                            {
                                label: t('creator.tiebreakerGameUnnamed'),
                                items: draft.games.slice(regularGameCount),
                                header: <hr className={styles.divider} />,
                                emptyHint: t('creator.tiebreakerGameEmpty'),
                            },
                        ]}
                        keyOf={({ key }) => key}
                        selectedKeys={selected ? [selected.entry.key] : []}
                        hint={t('creator.dragHint')}
                        nameOf={(_, position) => nameOfGame(indexOfGame(position))}
                        onSelect={(gameKey) => setSelection({ page: 'settings', gameKey })}
                        onMove={([key = ''], { section, before }) =>
                            editor.moveGame(key, section === 1, before)
                        }
                    >
                        {({ game }, position) => {
                            const index = indexOfGame(position);
                            return (
                                <>
                                    <span className={styles.gameNumber}>
                                        {position.section === 1
                                            ? t('creator.tiebreakerGameShort')
                                            : index + 1}
                                    </span>
                                    <span className={styles.gameName}>
                                        {game.name.trim() || t('creator.unnamed')}
                                    </span>
                                    <ProblemBadge problems={problems.filter((p) => p.gameIndex === index)} />
                                </>
                            );
                        }}
                    </SortableSections>
                </nav>

                {selected ? (
                    <GameColumn
                        editor={editor}
                        draft={draft}
                        selected={selected}
                        selection={selection}
                        problems={problems.filter((p) => p.gameIndex === selected.index)}
                        fields={fieldsOf({ page: 'settings', gameKey: selected.entry.key })}
                        title={nameOfGame(selected.index)}
                        onSelect={setSelection}
                    />
                ) : (
                    <nav className={styles.rounds} aria-label={t('creator.generalSettings')}>
                        <h2 className={styles.gameTitle}>{t('creator.generalSettings')}</h2>
                        {BATTLE_PAGES.map(({ page, icon }) => (
                            <button
                                key={page}
                                type="button"
                                className={styles.tab}
                                aria-label={t(`creator.${page}`)}
                                aria-current={selection.page === page || undefined}
                                onClick={() => setSelection({ page })}
                            >
                                <Icon name={icon} />
                                <span className={styles.tabName}>{t(`creator.${page}`)}</span>
                                <ProblemBadge
                                    problems={
                                        page === 'errors'
                                            ? problems
                                            : problems.filter((p) => placeOf(p, draft).page === page)
                                    }
                                />
                            </button>
                        ))}
                    </nav>
                )}

                {/* Leaving a field, choosing something or clicking a button ends what counts as one step. */}
                <main
                    ref={main}
                    className={styles.editor}
                    onBlur={() => editor.endStep()}
                    onClick={() => editor.endStep()}
                    onChange={({ target }) => {
                        if (isChoice(target)) editor.endStep();
                    }}
                >
                    {lastSave === 'failed' && <Notice tone="error">{t('creator.saveFailed')}</Notice>}
                    <FieldProblemsContext value={fieldsOf(selection)}>
                        {selected ? (
                            <GamePage
                                key={revision}
                                editor={editor}
                                selected={selected}
                                selection={selection}
                                title={nameOfGame(selected.index)}
                                onSelect={setSelection}
                                onDelete={requestDeletion}
                            />
                        ) : selection.page === 'overview' ? (
                            <Overview
                                state={state}
                                nameOfGame={nameOfGame}
                                onOpen={(gameKey) => setSelection({ page: 'settings', gameKey })}
                            />
                        ) : selection.page === 'errors' ? (
                            <Errors problems={problems} onOpen={showProblem} />
                        ) : (
                            <GeneralSettings key={revision} editor={editor} state={state} />
                        )}
                    </FieldProblemsContext>
                </main>
            </div>

            {dialog?.type === 'addGame' && (
                <Popup
                    icon="warning"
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
                <DeleteDialog
                    title={dialog.title}
                    text={dialog.text}
                    onConfirm={(askAgain) => {
                        if (!askAgain) setSilenced([...silenced, dialog.of]);
                        dialog.run();
                        setDialog(null);
                    }}
                    onCancel={() => setDialog(null)}
                />
            )}
            {dialog?.type === 'leave' && (
                <Popup
                    icon="question"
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

/** Fields that are changed as a whole, and not by typing. */
function isChoice(target: EventTarget): boolean {
    return (
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLInputElement && ['checkbox', 'radio'].includes(target.type))
    );
}

/** What to show after something was changed there. Stays on the current page if the change is visible. */
function pageOf(place: ChangedPlace, current: Selection): Selection {
    switch (place.page) {
        case 'games':
            return current;
        case 'rounds':
            return 'gameKey' in current && current.gameKey === place.gameKey
                ? current
                : { page: 'settings', gameKey: place.gameKey };
        case 'general':
            return { page: 'general' };
        case 'settings':
        case 'defaults':
        case 'inheritance':
            return { page: place.page, gameKey: place.gameKey };
        case 'round':
            return current.page === 'round' && place.roundKeys.every((key) => current.roundKeys.includes(key))
                ? current
                : { page: 'round', gameKey: place.gameKey, roundKeys: place.roundKeys };
    }
}

/** Everything where Ctrl+A already selects the text. */
const TEXT_FIELDS =
    'textarea, select, input:not([type="checkbox"], [type="radio"], [type="range"]), [contenteditable]';

type Shortcuts = Record<'save' | 'undo' | 'redo' | 'selectAll', () => void>;

function useShortcuts({ save, undo, redo, selectAll }: Shortcuts) {
    const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
        const key = event.key.toLowerCase();
        if (key === 's') {
            event.preventDefault();
            if (!event.repeat) save();
        } else if (key === 'z' || key === 'y') {
            if (document.querySelector('dialog[open], :popover-open')) return;
            // Otherwise, the browser would undo typing on its own.
            event.preventDefault();
            if (key === 'y' || event.shiftKey) redo();
            else undo();
        } else if (key === 'a' && !event.shiftKey) {
            if (document.querySelector('dialog[open], :popover-open')) return;
            if (document.activeElement?.matches(TEXT_FIELDS)) return;
            event.preventDefault();
            selectAll();
        }
    });
    useEffect(() => {
        const listener = (event: KeyboardEvent) => onKeyDown(event);
        window.addEventListener('keydown', listener);
        return () => window.removeEventListener('keydown', listener);
    }, []);
}

/** Without this, the browser would open a file that is dropped anywhere else, and leave the Creator. */
function useIgnoredDrops() {
    useEffect(() => {
        const ignore = (event: DragEvent) => {
            if (event.defaultPrevented || !event.dataTransfer?.types.includes('Files')) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'none';
        };
        window.addEventListener('dragover', ignore);
        window.addEventListener('drop', ignore);
        return () => {
            window.removeEventListener('dragover', ignore);
            window.removeEventListener('drop', ignore);
        };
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

function RoundIcon({ look }: { look: RoundLook | undefined }) {
    if (!look) return null;
    return (
        <span className={styles.roundIcon} style={{ color: look.color }}>
            <Icon name={look.icon} />
        </span>
    );
}

interface GameColumnProps {
    editor: BattleEditor;
    draft: Draft;
    selected: SelectedGame;
    selection: Selection;
    problems: readonly Problem[];
    /** The problems of the settings page, as those of the list of rounds are part of it. */
    fields: FieldProblems;
    title: string;
    onSelect(selection: Selection): void;
}

/** The middle column: settings, defaults and rounds of the current game. */
function GameColumn({
    editor,
    draft,
    selected,
    selection,
    problems,
    fields,
    title,
    onSelect,
}: GameColumnProps) {
    const t = useTexts();
    const { key: gameKey, logic, game, roundKeys } = selected.entry;
    const rounds = logic.getRounds(game);
    const { InheritanceEditor, roundLook } = useGameModule(logic.type)?.ui ?? {};
    const canInherit = InheritanceEditor !== undefined;
    const pages = (['settings', 'defaults', 'inheritance'] as const).filter(
        (page) => page !== 'inheritance' || canInherit,
    );
    const roundsProblem = fields.find('rounds');
    const regularCount = regularRoundCount(selected.entry);
    const isTiebreaker = ({ section }: Pick<Position, 'section'>) => section === 1;
    const indexOf = (position: Position) => position.index + (isTiebreaker(position) ? regularCount : 0);
    const labelOf = (position: Position) => logic.roundLabel(rounds[indexOf(position)]);
    return (
        <nav className={styles.rounds} aria-label={title}>
            <h2 className={styles.gameTitle}>{title}</h2>
            {pages.map((page) => (
                <button
                    key={page}
                    type="button"
                    className={styles.tab}
                    aria-label={t(`creator.${page}`)}
                    aria-current={selection.page === page || undefined}
                    onClick={() => onSelect({ page, gameKey })}
                >
                    <Icon name={GAME_PAGE_ICONS[page]} />
                    <span className={styles.tabName}>{t(`creator.${page}`)}</span>
                    <ProblemBadge problems={problems.filter((p) => placeOf(p, draft).page === page)} />
                </button>
            ))}
            <hr className={styles.divider} />
            <SortableSections
                sections={[
                    {
                        label: t('creator.rounds'),
                        items: roundKeys.slice(0, regularCount),
                        header: (
                            <div className={styles.listHead}>
                                <h3 className={styles.listTitle}>{t('creator.rounds')}</h3>
                                <IconButton
                                    icon="shuffle"
                                    small
                                    label={t('creator.shuffle')}
                                    disabled={regularCount < 2}
                                    onClick={() => editor.shuffleRounds(gameKey)}
                                />
                            </div>
                        ),
                        emptyHint: game.tiebreakerCount > 0 ? t('creator.roundsEmpty') : undefined,
                        footer: (
                            <div className={styles.listActions}>
                                <Button
                                    icon="plus"
                                    onClick={() =>
                                        onSelect({
                                            page: 'round',
                                            gameKey,
                                            roundKeys: [editor.addRound(gameKey)],
                                        })
                                    }
                                >
                                    {t('creator.addRound')}
                                </Button>
                                {roundsProblem && <ProblemMessages problem={roundsProblem} />}
                            </div>
                        ),
                    },
                    {
                        label: t('creator.tiebreakers'),
                        items: roundKeys.slice(regularCount),
                        header: (
                            <>
                                <hr className={styles.divider} />
                                <h3 className={styles.listTitle}>{t('creator.tiebreakers')}</h3>
                            </>
                        ),
                        emptyHint: t('creator.tiebreakersEmpty'),
                    },
                ]}
                keyOf={(key) => key}
                selectedKeys={selection.page === 'round' ? selection.roundKeys : []}
                hint={t('creator.roundHint')}
                nameOf={(_, position) => {
                    const values = { number: position.index + 1 };
                    const number = isTiebreaker(position)
                        ? t('creator.tiebreaker', values)
                        : t('creator.round', values);
                    return `${number}: ${labelOf(position) || t('creator.emptyRound')}`;
                }}
                onSelect={(roundKey, modifiers) => {
                    const current = selection.page === 'round' ? selection : null;
                    const rounds = selectRounds(roundKeys, current, roundKey, modifiers);
                    onSelect({ page: 'round', gameKey, ...rounds });
                }}
                onMove={(moved, to) => editor.moveRounds(gameKey, moved, isTiebreaker(to), to.before)}
            >
                {(_, position) => (
                    <>
                        <span className={styles.roundNumber}>
                            {isTiebreaker(position)
                                ? t('creator.tiebreakerShort', { number: position.index + 1 })
                                : position.index + 1}
                        </span>
                        <RoundIcon look={roundLook?.(rounds[indexOf(position)])} />
                        <span className={styles.roundName} data-empty={!labelOf(position) || undefined}>
                            {labelOf(position) || t('creator.emptyRound')}
                        </span>
                        <ProblemBadge problems={problems.filter((p) => p.roundIndex === indexOf(position))} />
                    </>
                )}
            </SortableSections>
        </nav>
    );
}

interface GamePageProps extends Omit<GameColumnProps, 'draft' | 'problems' | 'fields'> {
    onDelete(deletion: Deletion): void;
}

/** The right side for everything that belongs to a game. */
function GamePage({ editor, selected, selection, title, onSelect, onDelete }: GamePageProps) {
    const t = useTexts();
    const { key: gameKey, roundKeys: allKeys, logic, game } = selected.entry;
    const common = { editor, selected };

    if (selection.page === 'defaults') return <GameDefaults {...common} />;
    if (selection.page === 'inheritance') return <GameInheritance {...common} />;

    if (selection.page === 'round') {
        const { roundKeys } = selection;
        const count = roundKeys.length;
        const index = allKeys.indexOf(roundKeys[0] ?? '');
        const label = logic.roundLabel(logic.getRounds(game)[index]);
        const run = () => {
            const last = allKeys.findLastIndex((key) => roundKeys.includes(key));
            const neighbor = allKeys[last + 1] ?? allKeys.findLast((key) => !roundKeys.includes(key)) ?? null;
            onSelect(
                neighbor === null
                    ? { page: 'settings', gameKey }
                    : { page: 'round', gameKey, roundKeys: [neighbor] },
            );
            editor.deleteRounds(gameKey, roundKeys);
        };
        const question =
            count === 1
                ? {
                      title: t('creator.deleteRoundQuestion'),
                      text: t('creator.deleteRoundText', {
                          name: label || roundTitle(t, selected.entry, index),
                      }),
                  }
                : {
                      title: t('creator.deleteRoundsQuestion', { count }),
                      text: t('creator.deleteRoundsText', { count }),
                  };
        return (
            <RoundPage
                {...common}
                roundKeys={roundKeys}
                onDuplicate={() =>
                    onSelect({
                        page: 'round',
                        gameKey,
                        roundKeys: editor.duplicateRounds(gameKey, roundKeys),
                    })
                }
                onDelete={() => onDelete({ of: 'round', ...question, run })}
            />
        );
    }

    return (
        <GameSettings
            {...common}
            onDuplicate={() => onSelect({ page: 'settings', gameKey: editor.duplicateGame(gameKey) })}
            onDelete={() =>
                onDelete({
                    of: 'game',
                    title: t('creator.deleteGameQuestion'),
                    text: t('creator.deleteGameText', { name: title }),
                    run: () => {
                        editor.deleteGame(gameKey);
                        onSelect({ page: 'general' });
                    },
                })
            }
        />
    );
}
