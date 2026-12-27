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
    const { entry, index } = selected;
    const { game, key, logic } = entry;
    const SettingsEditor = useGameModule(logic.type)?.ui.SettingsEditor;
    return (
        <Page
            title={t('creator.gameUnnamed', { number: index + 1 })}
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
    roundKey: string;
    onDuplicate(): void;
    onDelete(): void;
}

export function RoundPage({ editor, selected, roundKey, onDuplicate, onDelete }: RoundPageProps) {
    const t = useTexts();
    const { key: gameKey, logic, game, roundKeys } = selected.entry;
    const { RoundEditor, RoundNameEditor } = useGameModule(logic.type)?.ui ?? {};
    const roundIndex = roundKeys.indexOf(roundKey);

    const media = useGameMedia(editor, gameKey);
    const round = logic.getRounds(game)[roundIndex];
    const changeRound = (changed: unknown) => editor.updateRound(gameKey, roundKey, changed);

    return (
        <Page
            title={roundTitle(t, selected.entry, roundIndex)}
            titleField={RoundNameEditor && <RoundNameEditor round={round} onChange={changeRound} />}
            actions={
                <>
                    <Button icon="duplicate" onClick={onDuplicate}>
                        {t('creator.duplicateRound')}
                    </Button>
                    <Button icon="delete" look="wrong" onClick={onDelete}>
                        {t('creator.deleteRound')}
                    </Button>
                </>
            }
        >
            {RoundEditor && <RoundEditor key={roundKey} round={round} onChange={changeRound} media={media} />}
            <div>
                <Checkbox
                    label={t('creator.isTiebreaker')}
                    checked={roundIndex >= regularRoundCount(selected.entry)}
                    onChange={(isTiebreaker) => editor.moveRound(gameKey, roundKey, isTiebreaker)}
                />
                <p className={styles.hint}>{t('creator.isTiebreakerHint')}</p>
            </div>
        </Page>
    );
}
