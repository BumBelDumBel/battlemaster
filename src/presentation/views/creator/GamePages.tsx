import { useMemo, type ReactNode } from 'react';
import { regularRoundCount, type LoadedGame } from '@/application/battle/loadBattle.ts';
import type { BattleEditor } from '@/application/editing/BattleEditor.ts';
import type { MediaImporter } from '../../gameModules/gameUi.ts';
import type { AppTexts } from '../../i18n/en.ts';
import { useTexts, type Translate } from '../../i18n/texts.ts';
import { useGameModule } from '../../state/services.ts';
import { Button } from '../../widgets/Button.tsx';
import { Checkbox, TextField } from '../../widgets/Fields.tsx';
import { ProblemArea } from '../../widgets/ProblemArea.tsx';
import styles from './Creator.module.css';
import type { SelectedGame } from './selection.ts';
import { WinConditionEditor } from './WinConditionEditor.tsx';

interface GamePageProps {
    editor: BattleEditor;
    selected: SelectedGame;
}

interface PageProps {
    title: string;
    actions?: ReactNode;
    children: ReactNode;
}

function Page({ title, actions, children }: PageProps) {
    return (
        <>
            <header className={styles.header}>
                <h2>{title}</h2>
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
            title={roundTitle(t, selected.entry, roundIndex)}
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
            {RoundEditor && (
                <RoundEditor
                    key={roundKey}
                    round={logic.getRounds(game)[roundIndex]}
                    onChange={(round) => editor.updateRound(gameKey, roundKey, round)}
                    media={media}
                />
            )}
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
