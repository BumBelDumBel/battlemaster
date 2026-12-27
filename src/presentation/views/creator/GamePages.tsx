import { useMemo, type ReactNode } from 'react';
import { regularRoundCount, type LoadedGame } from '@/application/battle/loadBattle.ts';
import type { BattleEditor } from '@/application/editing/BattleEditor.ts';
import type { AppTexts } from '../../i18n/en.ts';
import { useTexts, type Translate } from '../../i18n/texts.ts';
import { useGameModule } from '../../state/services.ts';
import { Button } from '../../widgets/Button.tsx';
import { Checkbox, TextField } from '../../widgets/Fields.tsx';
import { ProblemArea } from '../../widgets/ProblemArea.tsx';
import { createMediaImporter } from './createMediaImporter.ts';
import styles from './Creator.module.css';
import type { SelectedGame } from './selection.ts';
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
    children: ReactNode;
}

function useGameMedia(editor: BattleEditor, gameKey: string) {
    return useMemo(() => createMediaImporter(editor, { type: 'game', key: gameKey }), [editor, gameKey]);
}

function Page({ title, titleField, actions, children }: PageProps) {
    return (
        <>
            <header className={styles.header}>
                <h2>{title}</h2>
                {titleField && <div className={styles.titleField}>{titleField}</div>}
                <div className={styles.buttons}>{actions}</div>
            </header>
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
    return (
        <Page
            title={
                isTiebreaker
                    ? t('creator.tiebreakerGameUnnamed')
                    : t('creator.gameUnnamed', { number: index + 1 })
            }
            actions={
                <>
                    <Button icon="duplicate" onClick={onDuplicate}>
                        {t('creator.duplicateGame')}
                    </Button>
                    <Button icon="delete" look="wrong" onClick={onDelete}>
                        {t('creator.deleteGame')}
                    </Button>
                </>
            }
        >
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
            <ProblemArea name="rounds" />
            {SettingsEditor && (
                <SettingsEditor game={game} onChange={(changed) => editor.updateGame(key, changed)} />
            )}
            <hr className={styles.divider} />
            <div>
                <Checkbox
                    label={t('creator.isTiebreaker')}
                    checked={isTiebreaker}
                    onChange={(checked) => editor.moveGame(key, checked)}
                />
                <p className={styles.hint}>{t('creator.isTiebreakerGameHint')}</p>
            </div>
        </Page>
    );
}

export function GameDefaults({ editor, selected }: GamePageProps) {
    const t = useTexts();
    const { game, key, logic } = selected.entry;
    const { DefaultsEditor, RoundsFromMedia } = useGameModule(logic.type)?.ui ?? {};
    const media = useGameMedia(editor, key);
    return (
        <Page title={t('creator.defaults')}>
            <p className={styles.hint}>{t('creator.defaultsHint')}</p>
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
                    <Button icon="duplicate" onClick={onDuplicate}>
                        {t('creator.duplicateRound', { count })}
                    </Button>
                    <Button icon="delete" look="wrong" onClick={onDelete}>
                        {t('creator.deleteRound', { count })}
                    </Button>
                </>
            }
        >
            {RoundEditor && (
                <RoundEditor key={editorKey} rounds={rounds} onChange={changeRounds} media={media} />
            )}
            <hr className={styles.divider} />
            <div>
                <Checkbox
                    label={t('creator.isTiebreaker')}
                    checked={tiebreakers.length > 0}
                    isMixed={tiebreakers.length > 0 && tiebreakers.length < count}
                    onChange={(isTiebreaker) => {
                        // The others are already in the right section, and keep their place.
                        const moved = roundKeys.filter((key) => tiebreakers.includes(key) !== isTiebreaker);
                        editor.moveRounds(gameKey, moved, isTiebreaker);
                    }}
                />
                <p className={styles.hint}>{t('creator.isTiebreakerHint')}</p>
            </div>
        </Page>
    );
}
