import { createStore, type StoreApi } from 'zustand/vanilla';
import type { BaseGame } from '@/domain/files/battleFile.ts';
import { findSkinAssets } from '@/domain/files/skin.ts';
import {
    LARGE_FILE_BYTES,
    mediaKindOf,
    mimeTypeOf,
    type AcceptedMedia,
    type MediaKind,
} from '@/domain/media/mediaFormats.ts';
import { findProblems, type Problem } from '../battle/findProblems.ts';
import { rememberBattle, type RememberingDependencies } from '../battle/rememberBattle.ts';
import { gameAssetsOf, regularRoundCount } from '../battle/loadBattle.ts';
import type { AnyGameLogic } from '../gameModules/gameLogic.ts';
import type { ArchiveFormat } from '../ports/archive.ts';
import type { FileAccess, MediaProbe, NamedFile, WritableFile } from '../ports/files.ts';
import type { System } from '../ports/system.ts';
import { findAssetName } from './addAsset.ts';
import { checkable, filesOf, type Assets, type Draft, type DraftBattle, type DraftGame } from './draft.ts';
import { findChangedPlace, type ChangedPlace } from './findChangedPlace.ts';

/** How many steps can be undone. */
const MAX_STEPS = 200;

export interface EditorState {
    draft: Draft;
    hasUnsavedChanges: boolean;
    isSaving: boolean;
    problems: Problem[];
    canUndo: boolean;
    canRedo: boolean;
}

export interface EditorDependencies extends RememberingDependencies {
    files: FileAccess;
    probe: MediaProbe;
    archiveFormat: ArchiveFormat;
    system: System;
    appVersion: string;
}

export type SaveOutcome = 'saved' | 'cancelled' | 'failed';

export type ImportOutcome =
    | { type: 'imported'; kind: MediaKind; path: string; isLarge: boolean }
    | { type: 'unsupportedFormat' }
    | { type: 'notPlayable' };

/** What happened to a file that was added for a skin. */
export interface SkinFileResult {
    name: string;
    outcome:
        | 'added'
        /** The skin does not use a file with this name. */
        | 'unused'
        /** Something else uses the file with this name, and would change as well. */
        | 'usedElsewhere';
}

/** Where an imported file is added to: the battle itself, or the game with the given key. */
export type ImportTarget = { type: 'battle' } | { type: 'game'; key: string };

interface DraftRound {
    key: string;
    round: unknown;
    isTiebreaker: boolean;
}

/** Changes a battle in the Creator, and saves it. */
export class BattleEditor {
    readonly store: StoreApi<EditorState>;
    readonly #dependencies: EditorDependencies;
    #saved: Draft | null;
    #file: WritableFile | null;
    #past: Draft[] = [];
    #future: Draft[] = [];
    /** Whether further typing belongs to the last step. */
    #isStepOpen = false;
    /** The next change uses a file that was just imported, and has nothing to do with any typing. */
    #isImporting = false;
    #lastImport: Promise<unknown> = Promise.resolve();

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
            canUndo: false,
            canRedo: false,
        }));
    }

    get #draft(): Draft {
        return this.store.getState().draft;
    }

    #show(draft: Draft): void {
        this.store.setState({
            draft,
            hasUnsavedChanges: draft !== this.#saved,
            problems: findProblems(checkable(draft)),
            canUndo: this.#past.length > 0,
            canRedo: this.#future.length > 0,
        });
    }

    /** @param isEdit Edits of values are combined into one step until `endStep` is called. */
    #change(changes: Partial<Draft>, isEdit = false): void {
        const canCombine = isEdit && !this.#isImporting;
        if (!canCombine || !this.#isStepOpen) {
            this.#past = [...this.#past.slice(1 - MAX_STEPS), this.#draft];
        }
        this.#future = [];
        this.#isStepOpen = canCombine;
        this.#isImporting = false;
        this.#show({ ...this.#draft, ...changes });
    }

    // ---- Undo and redo ----

    /** The next edit is a step of its own. Called e.g. when a field is left. */
    endStep(): void {
        this.#isStepOpen = false;
    }

    /** Returns what was changed by this, or null if there is nothing to undo. */
    undo(): ChangedPlace | null {
        return this.#travel(this.#past, this.#future);
    }

    redo(): ChangedPlace | null {
        return this.#travel(this.#future, this.#past);
    }

    #travel(from: Draft[], to: Draft[]): ChangedPlace | null {
        const draft = from.pop();
        if (!draft) return null;
        const current = this.#draft;
        to.push(current);
        this.endStep();
        this.#show(draft);
        return findChangedPlace(current, draft);
    }

    // ---- Battle ----

    updateBattle(changes: Partial<DraftBattle>): void {
        this.#change({ battle: { ...this.#draft.battle, ...changes } }, true);
    }

    /** Of the battle, or of a single game. */
    setSkin(target: ImportTarget, skinCss: string | null): void {
        if (target.type === 'battle') this.#change({ skinCss });
        else this.#changeGame(target.key, (entry) => ({ ...entry, skinCss }));
    }

    // ---- Games ----

    #createKey = () => this.#dependencies.system.uuid();

    #changeGame(key: string, change: (game: DraftGame) => DraftGame, isEdit = false): void {
        const games = this.#draft.games.map((game) => (game.key === key ? change(game) : game));
        this.#change({ games }, isEdit);
    }

    #splitGames(): { regular: DraftGame[]; tiebreakers: DraftGame[] } {
        const { games, battle } = this.#draft;
        const regularCount = games.length - battle.tiebreakerCount;
        return { regular: games.slice(0, regularCount), tiebreakers: games.slice(regularCount) };
    }

    #setGames(regular: readonly DraftGame[], tiebreakers: readonly DraftGame[]): void {
        const { battle } = this.#draft;
        const tiebreakerCount = tiebreakers.length;
        this.#change({
            games: [...regular, ...tiebreakers],
            battle: battle.tiebreakerCount === tiebreakerCount ? battle : { ...battle, tiebreakerCount },
        });
    }

    /** Adds a regular game, and returns its key. */
    addGame(logic: AnyGameLogic): string {
        const key = this.#createKey();
        const game: DraftGame = {
            key,
            logic,
            game: logic.createGame(''),
            skinCss: null,
            roundKeys: [],
            assets: new Map(),
        };
        const { regular, tiebreakers } = this.#splitGames();
        this.#setGames([...regular, game], tiebreakers);
        return key;
    }

    /** For everything but the rounds. */
    updateGame(key: string, game: BaseGame): void {
        this.#changeGame(key, (entry) => ({ ...entry, game }), true);
    }

    /** Returns the key of the copy. The copy of a tiebreaker game is a regular one, as there can only be one. */
    duplicateGame(key: string): string {
        const original = this.#draft.games.find((game) => game.key === key);
        if (!original) return key;
        const copy = {
            ...original,
            key: this.#createKey(),
            roundKeys: original.roundKeys.map(this.#createKey),
        };
        const { regular, tiebreakers } = this.#splitGames();
        const index = regular.indexOf(original);
        const position = index < 0 ? regular.length : index + 1;
        this.#setGames([...regular.slice(0, position), copy, ...regular.slice(position)], tiebreakers);
        return copy.key;
    }

    deleteGame(key: string): void {
        const { regular, tiebreakers } = this.#splitGames();
        const isOther = (game: DraftGame) => game.key !== key;
        this.#setGames(regular.filter(isOther), tiebreakers.filter(isOther));
    }

    /**
     * Moves a game, or makes it the tiebreaker game. As there can only be one, the previous one becomes the
     * last regular game.
     *
     * @param before The regular game in front of which it is inserted. By default, it is moved to the end.
     */
    moveGame(key: string, isTiebreaker: boolean, before: string | null = null): void {
        const { regular, tiebreakers } = this.#splitGames();
        const moved = this.#draft.games.find((game) => game.key === key);
        if (!moved) return;
        const others = regular.filter((game) => game !== moved);
        if (isTiebreaker) {
            if (!tiebreakers.includes(moved)) this.#setGames([...others, ...tiebreakers], [moved]);
            return;
        }
        // It cannot be inserted in front of itself, but in front of whatever comes next.
        const start = before === null ? regular.length : regular.findIndex((game) => game.key === before);
        const next = regular.slice(start).find((game) => game !== moved);
        const index = next ? others.indexOf(next) : others.length;
        const changed = [...others.slice(0, index), moved, ...others.slice(index)];
        if (changed.every((game, position) => game === regular[position])) return;
        this.#setGames(
            changed,
            tiebreakers.filter((game) => game !== moved),
        );
    }

    // ---- Rounds ----

    #changeRounds(
        gameKey: string,
        change: (rounds: DraftRound[], entry: DraftGame) => DraftRound[],
        isEdit = false,
    ): void {
        const changeEntry = (entry: DraftGame): DraftGame => {
            const { logic, game, roundKeys } = entry;
            const regularCount = regularRoundCount(entry);
            const rounds = logic.getRounds(game).map((round, index) => ({
                key: roundKeys[index] ?? '',
                round,
                isTiebreaker: index >= regularCount,
            }));
            const changed = change(rounds, entry);
            const tiebreakers = changed.filter(({ isTiebreaker }) => isTiebreaker);
            const sorted = [...changed.filter(({ isTiebreaker }) => !isTiebreaker), ...tiebreakers];
            return {
                ...entry,
                game: {
                    ...logic.withRounds(
                        game,
                        sorted.map(({ round }) => round),
                    ),
                    tiebreakerCount: tiebreakers.length,
                },
                roundKeys: sorted.map(({ key }) => key),
            };
        };
        this.#changeGame(gameKey, changeEntry, isEdit);
    }

    /** Adds a regular round, and returns its key. */
    addRound(gameKey: string): string {
        const key = this.#createKey();
        this.#changeRounds(gameKey, (rounds, { logic, game }) => [
            ...rounds,
            { key, round: logic.createRound(game), isTiebreaker: false },
        ]);
        return key;
    }

    /** Adds finished rounds behind the regular ones, as a single step. */
    addRounds(gameKey: string, added: readonly unknown[]): void {
        this.#changeRounds(gameKey, (rounds) => [
            ...rounds,
            ...added.map((round) => ({ key: this.#createKey(), round, isTiebreaker: false })),
        ]);
    }

    /** Applies the same change to one or several rounds. */
    updateRounds(gameKey: string, roundKeys: readonly string[], change: (round: unknown) => unknown): void {
        this.#changeRounds(
            gameKey,
            (rounds) =>
                rounds.map((entry) =>
                    roundKeys.includes(entry.key) ? { ...entry, round: change(entry.round) } : entry,
                ),
            true,
        );
    }

    /**
     * Inserts the copies behind the last of the given rounds, separately for regular and tiebreaker rounds.
     * Returns their keys.
     */
    duplicateRounds(gameKey: string, roundKeys: readonly string[]): string[] {
        const added: string[] = [];
        this.#changeRounds(gameKey, (rounds) =>
            [false, true].flatMap((isTiebreaker) => {
                const section = rounds.filter((round) => round.isTiebreaker === isTiebreaker);
                const isCopied = ({ key }: DraftRound) => roundKeys.includes(key);
                const copies = section
                    .filter(isCopied)
                    .map((round) => ({ ...round, key: this.#createKey() }));
                added.push(...copies.map(({ key }) => key));
                const end = section.findLastIndex(isCopied) + 1;
                return [...section.slice(0, end), ...copies, ...section.slice(end)];
            }),
        );
        return added;
    }

    deleteRounds(gameKey: string, roundKeys: readonly string[]): void {
        this.#changeRounds(gameKey, (rounds) => rounds.filter(({ key }) => !roundKeys.includes(key)));
    }

    /**
     * Moves one or several rounds, which keep their order.
     *
     * @param before The round in front of which they are inserted. By default, they are moved to the end of
     * the regular or tiebreaker rounds.
     */
    moveRounds(
        gameKey: string,
        roundKeys: readonly string[],
        isTiebreaker: boolean,
        before: string | null = null,
    ): void {
        const entry = this.#draft.games.find(({ key }) => key === gameKey);
        if (!entry) return;
        const isMoved = (key: string) => roundKeys.includes(key);
        const regularCount = regularRoundCount(entry);
        const sections = [entry.roundKeys.slice(0, regularCount), entry.roundKeys.slice(regularCount)];
        const section = sections[isTiebreaker ? 1 : 0] ?? [];
        // They cannot be inserted in front of themselves, but in front of whatever comes next.
        const start = before === null ? section.length : section.indexOf(before);
        const next = section.slice(start).find((key) => !isMoved(key));
        const others = section.filter((key) => !isMoved(key));
        const index = next === undefined ? others.length : others.indexOf(next);
        const moved = entry.roundKeys.filter(isMoved);
        const changed = [...others.slice(0, index), ...moved, ...others.slice(index)];
        if (changed.join() === section.join()) return;

        this.#changeRounds(gameKey, (rounds) => {
            const target = changed.flatMap((key) => rounds.filter((round) => round.key === key));
            const rest = rounds.filter(({ key }) => !changed.includes(key));
            return [...rest, ...target.map((round) => ({ ...round, isTiebreaker }))];
        });
    }

    /** Shuffles the regular rounds of a game once. Tiebreaker rounds keep their order. */
    shuffleRounds(gameKey: string): void {
        this.#changeRounds(gameKey, (rounds) => {
            const shuffled = rounds.filter(({ isTiebreaker }) => !isTiebreaker);
            for (let last = shuffled.length - 1; last > 0; last--) {
                const other = this.#dependencies.system.random(last + 1);
                const [a, b] = [shuffled[last], shuffled[other]];
                if (a && b) [shuffled[last], shuffled[other]] = [b, a];
            }
            return [...shuffled, ...rounds.filter(({ isTiebreaker }) => isTiebreaker)];
        });
    }

    // ---- Files ----

    /** Lets the user choose media files. Returns nothing if the user cancels. */
    async chooseMedia(accepts: AcceptedMedia, many: boolean): Promise<NamedFile[]> {
        const { files } = this.#dependencies;
        if (many) return files.openMany(accepts);
        const file = await files.open(accepts);
        return file ? [file] : [];
    }

    /** Copies a file into the battle. It is only saved if it is also used somewhere. */
    addMedia(accepts: AcceptedMedia, target: ImportTarget, file: NamedFile): Promise<ImportOutcome> {
        // Two files at the same time could get the same name.
        const outcome = this.#lastImport.then(() => this.#addMedia(accepts, target, file));
        this.#lastImport = outcome.catch(() => undefined);
        return outcome;
    }

    async #addMedia(
        accepts: AcceptedMedia,
        target: ImportTarget,
        { name, content }: NamedFile,
    ): Promise<ImportOutcome> {
        const kind = mediaKindOf(name);
        if (!kind || (accepts !== 'media' && accepts !== kind)) return { type: 'unsupportedFormat' };
        // A copy in memory, as the original file might be changed or deleted before saving.
        const copy = new Blob([await content.arrayBuffer()], { type: mimeTypeOf(name) });
        if (!(await this.#dependencies.probe.canPlay(kind, copy))) return { type: 'notPlayable' };

        const assetsOf = () => this.#ownerOf(target)?.assets ?? new Map<string, Blob>();
        const path = await findAssetName(assetsOf(), name, copy);
        const assets = new Map(assetsOf()).set(path, copy);
        this.#addUnused(
            target.type === 'battle'
                ? { ...this.#draft, assets }
                : {
                      ...this.#draft,
                      games: this.#draft.games.map((game) =>
                          game.key === target.key ? { ...game, assets } : game,
                      ),
                  },
        );
        return { type: 'imported', kind, path, isLarge: copy.size > LARGE_FILE_BYTES };
    }

    /**
     * A new file changes nothing as long as nobody uses it, as it would not even be saved. So this is not
     * a step, but part of the change that uses the file.
     */
    #addUnused(draft: Draft): void {
        if (this.#saved === this.#draft) this.#saved = draft;
        this.#isImporting = true;
        this.#show(draft);
    }

    #ownerOf(target: ImportTarget): Draft | DraftGame | undefined {
        return target.type === 'battle'
            ? this.#draft
            : this.#draft.games.find(({ key }) => key === target.key);
    }

    /** Lets the user choose a skin.css. Returns false if nothing was chosen. */
    async importSkin(target: ImportTarget): Promise<boolean> {
        const picked = await this.#dependencies.files.open('skin');
        if (!picked) return false;
        this.setSkin(target, await picked.content.text());
        return true;
    }

    /** Lets the user choose files for a skin. Returns nothing if the user cancels. */
    chooseSkinFiles(): Promise<NamedFile[]> {
        return this.#dependencies.files.openMany('any');
    }

    /** Adds files that are used by a skin, or replaces them. All of them together are a single step. */
    addSkinFiles(target: ImportTarget, files: readonly NamedFile[]): Promise<SkinFileResult[]> {
        const results = this.#lastImport.then(() => this.#addSkinFiles(target, files));
        this.#lastImport = results.catch(() => undefined);
        return results;
    }

    async #addSkinFiles(target: ImportTarget, files: readonly NamedFile[]): Promise<SkinFileResult[]> {
        // Copies in memory, as the original files might be changed or deleted before saving.
        const copies = await Promise.all(
            files.map(async ({ name, content }) => ({
                name,
                content: new Blob([await content.arrayBuffer()], { type: mimeTypeOf(name) }),
            })),
        );
        const owner = this.#ownerOf(target);
        if (!owner) return [];
        const others = 'logic' in owner ? gameAssetsOf(owner) : Object.values(owner.battle.assets);
        const added = new Map<string, Blob>();
        const results = copies.map(({ name, content }): SkinFileResult => {
            const paths = findSkinAssets(owner.skinCss ?? '', name);
            if (paths.length === 0) return { name, outcome: 'unused' };
            if (paths.some((path) => others.includes(path))) return { name, outcome: 'usedElsewhere' };
            for (const path of paths) added.set(path, content);
            return { name, outcome: 'added' };
        });
        if (added.size > 0) {
            const assets: Assets = new Map([...owner.assets, ...added]);
            if (target.type === 'battle') this.#change({ assets });
            else this.#changeGame(target.key, (entry) => ({ ...entry, assets }));
        }
        return results;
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
        this.endStep();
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
            // Every time, as the name could have changed.
            await rememberBattle(draft.battle.name, this.#file, this.#dependencies);
            return 'saved';
        } catch (error) {
            logger.error('Saving the battle failed', error);
            return 'failed';
        } finally {
            this.store.setState({ isSaving: false, hasUnsavedChanges: this.#draft !== this.#saved });
        }
    }
}
