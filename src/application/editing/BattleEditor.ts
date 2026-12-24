import { createStore, type StoreApi } from 'zustand/vanilla';
import type { BaseGame } from '@/domain/files/battleFile.ts';
import {
    isSupportedMedia,
    LARGE_FILE_BYTES,
    mimeTypeOf,
    type MediaKind,
} from '@/domain/media/mediaFormats.ts';
import { findProblems, type Problem } from '../battle/findProblems.ts';
import type { AnyGameLogic } from '../gameModules/gameLogic.ts';
import type { ArchiveFormat } from '../ports/archive.ts';
import type { FileAccess, MediaProbe, PickedFile, WritableFile } from '../ports/files.ts';
import type { Logger, System } from '../ports/system.ts';
import { findAssetName } from './addAsset.ts';
import { checkable, filesOf, type Draft, type DraftBattle, type DraftGame } from './draft.ts';

export interface EditorState {
    draft: Draft;
    hasUnsavedChanges: boolean;
    isSaving: boolean;
    problems: Problem[];
}

export interface EditorDependencies {
    files: FileAccess;
    probe: MediaProbe;
    archiveFormat: ArchiveFormat;
    system: System;
    logger: Logger;
    appVersion: string;
}

export type SaveOutcome = 'saved' | 'cancelled' | 'failed';

export type ImportOutcome =
    | { type: 'imported'; path: string; isLarge: boolean }
    | { type: 'unsupportedFormat' }
    | { type: 'notPlayable' }
    | { type: 'cancelled' };

/** Where an imported file is added to: the battle itself, or the game with the given key. */
export type ImportTarget = { type: 'battle' } | { type: 'game'; key: string };

function move<T>(list: readonly T[], from: number, to: number): T[] {
    const result = [...list];
    result.splice(to, 0, ...result.splice(from, 1));
    return result;
}

function insertAfter<T>(list: readonly T[], index: number, item: T): T[] {
    return [...list.slice(0, index + 1), item, ...list.slice(index + 1)];
}

/** Changes a battle in the Creator, and saves it. */
export class BattleEditor {
    readonly store: StoreApi<EditorState>;
    readonly #dependencies: EditorDependencies;
    #saved: Draft | null;
    #file: WritableFile | null;

    /** @param file The opened .battle file, or null for a new battle. */
    constructor(draft: Draft, file: WritableFile | null, isNew: boolean, dependencies: EditorDependencies) {
        this.#dependencies = dependencies;
        this.#saved = isNew ? null : draft;
        this.#file = file;
        this.store = createStore<EditorState>(() => ({
            draft,
            hasUnsavedChanges: isNew,
            isSaving: false,
            problems: findProblems(checkable(draft)),
        }));
    }

    get #draft(): Draft {
        return this.store.getState().draft;
    }

    #change(changes: Partial<Draft>): void {
        const draft = { ...this.#draft, ...changes };
        this.store.setState({
            draft,
            hasUnsavedChanges: true,
            problems: findProblems(checkable(draft)),
        });
    }

    // ---- Battle ----

    updateBattle(changes: Partial<DraftBattle>): void {
        this.#change({ battle: { ...this.#draft.battle, ...changes } });
    }

    setSkin(skinCss: string | null): void {
        this.#change({ skinCss });
    }

    // ---- Games ----

    #createKey = () => this.#dependencies.system.uuid();

    #changeGame(key: string, change: (game: DraftGame) => DraftGame): void {
        this.#change({ games: this.#draft.games.map((game) => (game.key === key ? change(game) : game)) });
    }

    /** Returns the key of the new game. */
    addGame(logic: AnyGameLogic): string {
        const key = this.#createKey();
        const game: DraftGame = { key, logic, game: logic.createGame(''), roundKeys: [], assets: new Map() };
        this.#change({ games: [...this.#draft.games, game] });
        return key;
    }

    /** For everything but the rounds. */
    updateGame(key: string, game: BaseGame): void {
        this.#changeGame(key, (entry) => ({ ...entry, game }));
    }

    duplicateGame(key: string): string {
        const index = this.#draft.games.findIndex((game) => game.key === key);
        const original = this.#draft.games[index];
        if (!original) return key;
        const copy = {
            ...original,
            key: this.#createKey(),
            roundKeys: original.roundKeys.map(this.#createKey),
        };
        this.#change({ games: insertAfter(this.#draft.games, index, copy) });
        return copy.key;
    }

    deleteGame(key: string): void {
        this.#change({ games: this.#draft.games.filter((game) => game.key !== key) });
    }

    moveGame(from: number, to: number): void {
        if (from !== to) this.#change({ games: move(this.#draft.games, from, to) });
    }

    // ---- Rounds ----

    #changeRounds(
        gameKey: string,
        change: (
            rounds: { key: string; round: unknown }[],
            entry: DraftGame,
        ) => { key: string; round: unknown }[],
    ): void {
        this.#changeGame(gameKey, (entry) => {
            const { logic, game, roundKeys } = entry;
            const rounds = logic.getRounds(game).map((round, i) => ({ key: roundKeys[i] ?? '', round }));
            const changed = change(rounds, entry);
            return {
                ...entry,
                game: logic.withRounds(
                    game,
                    changed.map(({ round }) => round),
                ),
                roundKeys: changed.map(({ key }) => key),
            };
        });
    }

    /** Returns the key of the new round. */
    addRound(gameKey: string): string {
        const key = this.#createKey();
        this.#changeRounds(gameKey, (rounds, { logic, game }) => [
            ...rounds,
            { key, round: logic.createRound(game) },
        ]);
        return key;
    }

    updateRound(gameKey: string, roundKey: string, round: unknown): void {
        this.#changeRounds(gameKey, (rounds) =>
            rounds.map((entry) => (entry.key === roundKey ? { ...entry, round } : entry)),
        );
    }

    duplicateRound(gameKey: string, roundKey: string): string {
        const key = this.#createKey();
        this.#changeRounds(gameKey, (rounds) => {
            const index = rounds.findIndex((entry) => entry.key === roundKey);
            const original = rounds[index];
            return original ? insertAfter(rounds, index, { ...original, key }) : rounds;
        });
        return key;
    }

    deleteRound(gameKey: string, roundKey: string): void {
        this.#changeRounds(gameKey, (rounds) => rounds.filter(({ key }) => key !== roundKey));
    }

    moveRound(gameKey: string, from: number, to: number): void {
        if (from !== to) this.#changeRounds(gameKey, (rounds) => move(rounds, from, to));
    }

    /** Shuffles all rounds of a game once. */
    shuffleRounds(gameKey: string): void {
        this.#changeRounds(gameKey, (rounds) => {
            const shuffled = [...rounds];
            for (let last = shuffled.length - 1; last > 0; last--) {
                const other = this.#dependencies.system.random(last + 1);
                const [a, b] = [shuffled[last], shuffled[other]];
                if (a && b) [shuffled[last], shuffled[other]] = [b, a];
            }
            return shuffled;
        });
    }

    // ---- Files ----

    /** Lets the user choose a media file and copies it into the battle. */
    async importMedia(kind: MediaKind, target: ImportTarget): Promise<ImportOutcome> {
        const picked = await this.#dependencies.files.open(kind);
        return picked ? this.addMedia(kind, target, picked) : { type: 'cancelled' };
    }

    async addMedia(
        kind: MediaKind,
        target: ImportTarget,
        { name, content }: Pick<PickedFile, 'name' | 'content'>,
    ): Promise<ImportOutcome> {
        if (!isSupportedMedia(kind, name)) return { type: 'unsupportedFormat' };
        // A copy in memory, as the original file might be changed or deleted before saving.
        const copy = new Blob([await content.arrayBuffer()], { type: mimeTypeOf(name) });
        if (!(await this.#dependencies.probe.canPlay(kind, copy))) return { type: 'notPlayable' };

        const assetsOf = () =>
            target.type === 'battle'
                ? this.#draft.assets
                : (this.#draft.games.find(({ key }) => key === target.key)?.assets ??
                  new Map<string, Blob>());
        const path = await findAssetName(assetsOf(), name, copy);
        const assets = new Map(assetsOf()).set(path, copy);
        if (target.type === 'battle') this.#change({ assets });
        else this.#changeGame(target.key, (entry) => ({ ...entry, assets }));
        return { type: 'imported', path, isLarge: copy.size > LARGE_FILE_BYTES };
    }

    /** Lets the user choose a skin.css. Returns false if nothing was chosen. */
    async importSkin(): Promise<boolean> {
        const picked = await this.#dependencies.files.open('skin');
        if (!picked) return false;
        this.setSkin(await picked.content.text());
        return true;
    }

    /** If the file cannot be used anymore, the next attempt to save asks for a new location. */
    async #useFile(action: (file: WritableFile) => Promise<void>): Promise<void> {
        if (!this.#file) return;
        try {
            await action(this.#file);
        } catch (error) {
            this.#file = null;
            throw error;
        }
    }

    /** Has to be called right after a click or key press, as the browser might ask for a location. */
    async save(): Promise<SaveOutcome> {
        const { files, archiveFormat, system, logger, appVersion } = this.#dependencies;
        if (this.store.getState().isSaving) return 'cancelled';
        this.store.setState({ isSaving: true });
        const draft = this.#draft;
        const fileName = `${draft.battle.name.replace(/[\\/:*?"<>|]/g, '').trim() || 'battle'}.battle`;
        try {
            if (files.canWrite && !this.#file) {
                this.#file = await files.chooseTarget('battle', fileName);
                if (!this.#file) return 'cancelled';
            }
            // Packing can take longer than the browser remembers the click, so this has to happen before.
            await this.#useFile((file) => file.requestAccess());
            const content = await archiveFormat.pack(filesOf(draft, appVersion, new Date(system.now())));
            if (this.#file) await this.#useFile((file) => file.write(content));
            else files.download(fileName, content);
            this.#saved = draft;
            return 'saved';
        } catch (error) {
            logger.error('Saving the battle failed', error);
            return 'failed';
        } finally {
            this.store.setState({ isSaving: false, hasUnsavedChanges: this.#draft !== this.#saved });
        }
    }
}
