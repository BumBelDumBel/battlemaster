import { describe, expect, it } from 'vitest';
import { zipArchiveFormat } from '@/infrastructure/files/ZipArchiveFormat.ts';
import { logic } from '@/games/simple-question-answer/logic/index.ts';
import type { Game, Round } from '@/games/simple-question-answer/logic/schema.ts';
import { FakeSystem, silentLogger } from '@/testing/fakes.ts';
import { loadBattle } from '../battle/loadBattle.ts';
import type { AnyGameLogic } from '../gameModules/gameLogic.ts';
import type { FileAccess, WritableFile } from '../ports/files.ts';
import { BattleEditor } from './BattleEditor.ts';
import { checkEditable } from './checkEditable.ts';
import { draftFrom, emptyDraft } from './draft.ts';

const catalog = { find: (type: string) => (type === logic.type ? (logic as AnyGameLogic) : undefined) };
const image = (content: string, name = 'image.png') => ({ name, content: new Blob([content]) });

function createEditor(isNew = true) {
    const downloads: Blob[] = [];
    const files: FileAccess = {
        canWrite: false,
        open: () => Promise.resolve(null),
        openMany: () => Promise.resolve([]),
        chooseTarget: () => Promise.resolve(null),
        download: (_name, content) => downloads.push(content),
    };
    const system = new FakeSystem();
    const editor = new BattleEditor(emptyDraft('id', 'Battle'), null, isNew, {
        files,
        system,
        archiveFormat: zipArchiveFormat,
        probe: { canPlay: () => Promise.resolve(true) },
        lastBattles: { remember: () => Promise.resolve() },
        logger: silentLogger,
        appVersion: '0.1.0',
    });
    const save = async () => {
        expect(await editor.save()).toBe('saved');
        const file = downloads.at(-1);
        if (!file) throw new Error('Nothing was saved');
        return loadBattle(file, 'battle.battle', zipArchiveFormat, catalog);
    };
    return { editor, save, draft: () => editor.store.getState().draft, system };
}

describe('BattleEditor', () => {
    it('saves a battle that can be opened again', async () => {
        const { editor, save, draft, system } = createEditor();
        const first = editor.addGame(logic);
        editor.updateGame(first, { ...(draft().games[0]?.game as Game), name: 'First' });
        const round = editor.addRound(first);
        const imported = await editor.addMedia('image', { type: 'game', key: first }, image('picture'));
        expect(imported).toEqual({
            type: 'imported',
            kind: 'image',
            path: 'image.png',
            isLarge: false,
        });
        editor.updateRounds(first, [round], () => ({
            question: [{ type: 'image', value: 'image.png' }],
            answerType: { type: 'input' },
            answer: 'Yes',
        }));
        editor.addGame(logic);
        editor.moveGame(first, false);

        const loaded = await save();
        expect(loaded.games.map(({ game }) => game.name)).toEqual(['', 'First']);
        expect(await (await loaded.loadAsset(1, 'image.png')).text()).toBe('picture');
        expect(editor.store.getState().hasUnsavedChanges).toBe(false);

        const reopened = await draftFrom(loaded, () => system.uuid());
        expect(reopened.battle).toEqual(draft().battle);
        expect(reopened.games.map(({ game }) => game)).toEqual(draft().games.map(({ game }) => game));
    });

    it('removes unused files and renames different files with the same name', async () => {
        const { editor, save, draft } = createEditor();
        const add = async (content: string, name?: string) => {
            const result = await editor.addMedia('image', { type: 'battle' }, image(content, name));
            return result.type === 'imported' ? result.path : result.type;
        };
        expect(await add('one')).toBe('image.png');
        expect(await add('one')).toBe('image.png');
        expect(await add('two')).toBe('image-2.png');
        expect(await add('three', 'IMAGE.PNG')).toBe('IMAGE-3.PNG');
        expect(await add('text', 'file.txt')).toBe('unsupportedFormat');

        const both = await Promise.all([add('four', 'same.png'), add('five', 'same.png')]);
        expect(both).toEqual(['same.png', 'same-2.png']);

        editor.updateBattle({ assets: { ...draft().battle.assets, logo: 'image-2.png' } });
        const loaded = await save();
        expect(loaded.hasAsset('battle', 'image-2.png')).toBe(true);
        expect(loaded.hasAsset('battle', 'image.png')).toBe(false);
    });

    it('saves the skin, background and rules of a game with their files', async () => {
        const { editor, save, draft, system } = createEditor();
        editor.addGame(logic);
        const key = editor.addGame(logic);
        const target = { type: 'game', key } as const;
        editor.setSkin(target, `.bm-app { src: url(assets/fonts/Runes.woff2), url('assets/gem.svg') }`);
        const problems = () => editor.store.getState().problems.filter(({ field }) => field === 'skin');
        expect(problems()).toMatchObject([
            { severity: 'warning', gameIndex: 1 },
            { severity: 'warning', gameIndex: 1 },
        ]);

        await editor.addMedia('image', target, image('sky', 'sky.png'));
        const game = draft().games[1]!.game;
        editor.updateGame(key, { ...game, rules: 'One\n\nTwo', assets: { background: 'sky.png' } });
        const results = await editor.addSkinFiles(target, [
            image('font', 'runes.WOFF2'),
            image('gem', 'gem.svg'),
            image('other', 'other.svg'),
        ]);
        expect(results.map(({ outcome }) => outcome)).toEqual(['added', 'added', 'unused']);
        expect(problems()).toEqual([]);

        // All files are one step, and belong to the settings of the game.
        expect(editor.undo()).toEqual({ page: 'settings', gameKey: key });
        expect(problems()).toHaveLength(2);
        editor.redo();

        const loaded = await save();
        expect(loaded.skinCss).toBeNull();
        expect(loaded.games.map(({ skinCss }) => skinCss === null)).toEqual([true, false]);
        expect(loaded.games[1]?.game).toMatchObject({ assets: { background: 'sky.png' } });
        expect(await (await loaded.loadAsset(1, 'fonts/Runes.woff2')).text()).toBe('font');
        expect(await (await loaded.loadAsset(1, 'sky.png')).text()).toBe('sky');
        expect(loaded.hasAsset(1, 'other.svg')).toBe(false);

        const reopened = await draftFrom(loaded, () => system.uuid());
        expect([...reopened.games[1]!.assets.keys()].toSorted()).toEqual([
            'fonts/Runes.woff2',
            'gem.svg',
            'sky.png',
        ]);
    });

    it('replaces files of a skin, but none that are used by something else', async () => {
        const { editor, draft } = createEditor();
        const target = { type: 'battle' } as const;
        editor.setSkin(target, 'a { b: url(assets/image.png) url(assets/logo.png) url(assets/../x.png) }');
        await editor.addMedia('image', target, image('logo', 'logo.png'));
        editor.updateBattle({ assets: { logo: 'logo.png' } });
        await editor.addSkinFiles(target, [image('old')]);
        const results = await editor.addSkinFiles(target, [
            image('new'),
            image('changed', 'logo.png'),
            image('outside', 'x.png'),
        ]);
        expect(results.map(({ outcome }) => outcome)).toEqual(['added', 'usedElsewhere', 'unused']);
        expect(await draft().assets.get('image.png')?.text()).toBe('new');
        expect(await draft().assets.get('logo.png')?.text()).toBe('logo');
        expect(editor.undo()).toEqual({ page: 'general' });
        expect(await draft().assets.get('image.png')?.text()).toBe('old');
    });

    it('edits lists of games and rounds', () => {
        const { editor, draft } = createEditor();
        const game = editor.addGame(logic);
        const keys = [editor.addRound(game), editor.addRound(game), editor.addRound(game)];
        editor.moveRounds(game, [keys[2]!], false, keys[0]);
        expect(draft().games[0]?.roundKeys).toEqual([keys[2], keys[0], keys[1]]);
        const [copy] = editor.duplicateRounds(game, [keys[0]!]);
        expect(draft().games[0]?.roundKeys).toEqual([keys[2], keys[0], copy, keys[1]]);
        editor.deleteRounds(game, [keys[2]!]);
        editor.shuffleRounds(game);
        expect([...(draft().games[0]?.roundKeys ?? [])].sort()).toEqual([keys[0], copy, keys[1]].sort());

        const gameCopy = editor.duplicateGame(game);
        expect(draft().games.map(({ key }) => key)).toEqual([game, gameCopy]);
        editor.deleteGame(game);
        expect(draft().games.map(({ key }) => key)).toEqual([gameCopy]);
    });

    it('keeps tiebreaker rounds behind the others', async () => {
        const { editor, draft, save } = createEditor();
        const game = editor.addGame(logic);
        const [a, b, c] = [editor.addRound(game), editor.addRound(game), editor.addRound(game)];
        const order = () => [draft().games[0]?.roundKeys, draft().games[0]?.game.tiebreakerCount];
        editor.moveRounds(game, [a], true);
        expect(order()).toEqual([[b, c, a], 1]);
        const added = editor.addRound(game);
        expect(order()).toEqual([[b, c, added, a], 1]);
        const [copy] = editor.duplicateRounds(game, [a]);
        expect(order()).toEqual([[b, c, added, a, copy], 2]);
        editor.moveRounds(game, [b], true, a);
        expect(order()).toEqual([[c, added, b, a, copy], 3]);
        editor.shuffleRounds(game);
        expect(draft().games[0]?.roundKeys.slice(2)).toEqual([b, a, copy]);
        editor.moveRounds(game, [a], false, draft().games[0]!.roundKeys[0]);
        editor.deleteRounds(game, [b]);
        expect(order()[1]).toBe(1);
        expect((await save()).games[0]?.game.tiebreakerCount).toBe(1);

        for (const key of draft().games[0]!.roundKeys) editor.moveRounds(game, [key], true);
        const { problems } = editor.store.getState();
        expect(problems.map(({ message }) => message.code)).toContain('noRounds');
        expect(problems.at(-1)).toMatchObject({ roundIndex: 3, tiebreakerIndex: 3 });
    });

    it('moves, duplicates and changes several rounds together', () => {
        const { editor, draft } = createEditor();
        const game = editor.addGame(logic);
        const [a, b, c, d, e] = Array.from({ length: 5 }, () => editor.addRound(game)) as [
            string,
            string,
            string,
            string,
            string,
        ];
        const order = () => [draft().games[0]?.roundKeys, draft().games[0]?.game.tiebreakerCount];
        const steps = () => {
            let count = 0;
            while (editor.undo()) count++;
            for (let i = 0; i < count; i++) editor.redo();
            return count;
        };
        editor.moveRounds(game, [d, a], false, c);
        expect(order()).toEqual([[b, a, d, c, e], 0]);
        const before = steps();
        // In front of themselves is where they already are.
        editor.moveRounds(game, [a, d], false, a);
        expect(steps()).toBe(before);
        editor.moveRounds(game, [b, e], true);
        expect(order()).toEqual([[a, d, c, b, e], 2]);

        const copies = editor.duplicateRounds(game, [a, d, b]);
        expect(order()).toEqual([[a, d, copies[0], copies[1], c, b, copies[2], e], 3]);
        editor.updateRounds(game, copies, (round) => ({ ...(round as Round), shortName: 'Copy' }));
        const names = (draft().games[0]!.game as Game).rounds.map(({ shortName }) => shortName);
        expect(names.filter((name) => name === 'Copy')).toHaveLength(3);
        editor.deleteRounds(game, copies);
        expect(order()).toEqual([[a, d, c, b, e], 2]);
        expect(editor.undo()).toEqual({ page: 'round', gameKey: game, roundKeys: copies });
        expect(draft().games[0]?.roundKeys).toHaveLength(8);
    });

    it('has at most one tiebreaker game, which always comes last', async () => {
        const { editor, draft, save } = createEditor();
        const [a, b, c] = [editor.addGame(logic), editor.addGame(logic), editor.addGame(logic)];
        const order = () => [draft().games.map(({ key }) => key), draft().battle.tiebreakerCount];
        editor.moveGame(a, true);
        expect(order()).toEqual([[b, c, a], 1]);
        editor.moveGame(a, true);
        // The previous one is a regular game again.
        editor.moveGame(b, true);
        expect(order()).toEqual([[c, a, b], 1]);
        expect(editor.undo()).toEqual({ page: 'games' });
        expect(order()).toEqual([[b, c, a], 1]);
        editor.redo();

        const added = editor.addGame(logic);
        const copy = editor.duplicateGame(b);
        expect(order()).toEqual([[c, a, added, copy, b], 1]);
        editor.moveGame(copy, false, c);
        expect(order()).toEqual([[copy, c, a, added, b], 1]);
        expect((await save()).battle.tiebreakerCount).toBe(1);
        const { problems } = editor.store.getState();
        expect(problems.at(-1)).toMatchObject({ gameIndex: 4, isTiebreakerGame: true });

        editor.moveGame(b, false, a);
        expect(order()).toEqual([[copy, c, b, a, added], 0]);
        editor.moveGame(b, true);
        editor.deleteGame(b);
        expect(order()).toEqual([[copy, c, a, added], 0]);
        for (const key of [copy, c, a]) editor.deleteGame(key);
        editor.moveGame(added, true);
        expect(editor.store.getState().problems.map(({ message }) => message.code)).toContain('noGames');
    });

    it('recognizes the kind of a file', async () => {
        const { editor } = createEditor();
        const add = (accepts: 'media' | 'image', name: string) =>
            editor.addMedia(accepts, { type: 'battle' }, image('content', name));
        expect(await add('media', 'clip.MP4')).toMatchObject({ type: 'imported', kind: 'video' });
        expect(await add('media', 'sound.ogg')).toMatchObject({ type: 'imported', kind: 'audio' });
        expect(await add('image', 'clip.mp4')).toEqual({ type: 'unsupportedFormat' });
        expect(await add('media', 'text.txt')).toEqual({ type: 'unsupportedFormat' });
    });

    it('refuses rounds that it could not show', async () => {
        const { editor, save } = createEditor();
        const game = editor.addGame(logic);
        editor.addRound(game);
        const round = editor.addRound(game);
        checkEditable(await save());
        const text = { type: 'text', value: 'Text' };
        editor.updateRounds(game, [round], () => ({ question: [text, text], answerType: { type: 'input' } }));
        const loaded = await save();
        expect(() => checkEditable(loaded)).toThrow(
            expect.objectContaining({ code: 'severalTexts', gameIndex: 0, roundIndex: 1 }) as Error,
        );
    });

    it('knows about unsaved changes', async () => {
        const { editor, save } = createEditor(false);
        expect(editor.store.getState().hasUnsavedChanges).toBe(false);
        editor.updateBattle({ name: 'New name' });
        expect(editor.store.getState().hasUnsavedChanges).toBe(true);
        await save();
        expect(editor.store.getState().hasUnsavedChanges).toBe(false);
    });

    it('marks problems, but only warns about unreachable values', () => {
        const { editor, draft } = createEditor();
        const codes = () =>
            editor.store.getState().problems.map(({ severity, message }) => [severity, message.code]);
        expect(codes()).toEqual([['error', 'noGames']]);
        const game = editor.addGame(logic);
        const round = editor.addRound(game);
        editor.updateRounds(game, [round], () => ({
            question: [{ type: 'image', value: 'missing.png' }],
            answerType: { type: 'input' },
            answer: 'Yes',
        }));
        editor.updateGame(game, {
            ...draft().games[0]!.game,
            name: 'Game',
            winCondition: { type: 'firstToReach', value: 2 },
        });
        expect(codes()).toEqual([
            ['warning', 'gameUnreachable'],
            ['error', 'assetMissing'],
        ]);
        expect(editor.store.getState().problems[1]).toMatchObject({
            roundIndex: 0,
            field: 'asset:missing.png',
        });

        editor.updateBattle({ winCondition: { type: 'bestOf', value: 3 } });
        expect(editor.store.getState().problems[0]).toMatchObject({
            severity: 'warning',
            message: { code: 'battleBestOfTooHigh', detail: '3', count: 1 },
        });
    });
});

describe('undo and redo', () => {
    it('brings back a deleted game with its rounds and files', async () => {
        const { editor, draft } = createEditor();
        const game = editor.addGame(logic);
        editor.addRound(game);
        await editor.addMedia('image', { type: 'game', key: game }, image('picture'));
        const before = draft();
        editor.deleteGame(game);
        expect(editor.undo()).toEqual({ page: 'settings', gameKey: game });
        expect(draft()).toBe(before);
        expect(draft().games[0]?.assets.size).toBe(1);
        expect(editor.redo()).toEqual({ page: 'games' });
        expect(draft().games).toEqual([]);
        expect(editor.redo()).toBeNull();
    });

    it('combines typing until the field is left', () => {
        const { editor, draft } = createEditor();
        editor.updateBattle({ name: 'A' });
        editor.updateBattle({ name: 'AB' });
        editor.endStep();
        editor.updateBattle({ name: 'ABC' });
        expect(editor.undo()).toEqual({ page: 'general' });
        expect(draft().battle.name).toBe('AB');
        editor.undo();
        expect(draft().battle.name).toBe('Battle');
        expect(editor.store.getState()).toMatchObject({ canUndo: false, canRedo: true });
        editor.updateBattle({ name: 'Other' });
        expect(editor.store.getState().canRedo).toBe(false);
    });

    it('knows where something was changed', () => {
        const { editor, draft } = createEditor();
        const gameKey = editor.addGame(logic);
        const [first, second] = [editor.addRound(gameKey), editor.addRound(gameKey)];
        const game = () => draft().games[0]?.game as Game;

        editor.updateRounds(gameKey, [first], () => ({ ...game().rounds[0], shortName: 'New' }));
        expect(editor.undo()).toEqual({ page: 'round', gameKey, roundKeys: [first] });
        editor.deleteRounds(gameKey, [second]);
        expect(editor.undo()).toEqual({ page: 'round', gameKey, roundKeys: [second] });
        editor.moveRounds(gameKey, [first], false);
        expect(editor.undo()).toEqual({ page: 'rounds', gameKey });
        editor.moveRounds(gameKey, [second], true);
        expect(editor.undo()).toEqual({ page: 'rounds', gameKey });
        editor.updateGame(gameKey, { ...game(), name: 'New' });
        expect(editor.undo()).toEqual({ page: 'settings', gameKey });
        editor.updateGame(gameKey, { ...game(), defaults: { answerType: { type: 'input' } } } as Game);
        expect(editor.undo()).toEqual({ page: 'defaults', gameKey });
    });

    it('treats importing and using a file as one step', async () => {
        const { editor, draft } = createEditor(false);
        editor.updateBattle({ name: 'Typed' });
        await editor.addMedia('image', { type: 'battle' }, image('picture'));
        editor.updateBattle({ assets: { logo: 'image.png' } });
        editor.undo();
        expect(draft().battle).toMatchObject({ name: 'Typed', assets: {} });
        editor.undo();
        expect(editor.store.getState()).toMatchObject({ canUndo: false, hasUnsavedChanges: false });
    });

    it('adds several rounds as one step', () => {
        const { editor, draft } = createEditor();
        const game = editor.addGame(logic);
        const round = { question: [], answerType: { type: 'input' } };
        editor.moveRounds(game, [editor.addRound(game)], true);
        editor.addRounds(game, [round, round]);
        expect(draft().games[0]?.roundKeys).toHaveLength(3);
        expect(draft().games[0]?.game.tiebreakerCount).toBe(1);
        editor.undo();
        expect(draft().games[0]?.roundKeys).toHaveLength(1);
    });

    it('recognizes the saved state', async () => {
        const { editor, save } = createEditor();
        editor.updateBattle({ name: 'Saved' });
        await save();
        editor.updateBattle({ name: 'Changed' });
        expect(editor.store.getState().hasUnsavedChanges).toBe(true);
        editor.undo();
        expect(editor.store.getState().hasUnsavedChanges).toBe(false);
    });
});

describe('saving into a file', () => {
    function createFileEditor(file: WritableFile, newLocation: WritableFile | null = null) {
        const steps: string[] = [];
        const remembered: string[][] = [];
        const editor = new BattleEditor(emptyDraft('id', 'Battle'), file, false, {
            files: {
                canWrite: true,
                open: () => Promise.resolve(null),
                openMany: () => Promise.resolve([]),
                chooseTarget: () => {
                    steps.push('choose location');
                    return Promise.resolve(newLocation);
                },
                download: () => steps.push('download'),
            },
            system: new FakeSystem(),
            archiveFormat: {
                ...zipArchiveFormat,
                pack: (entries) => {
                    steps.push('pack');
                    return zipArchiveFormat.pack(entries);
                },
            },
            probe: { canPlay: () => Promise.resolve(true) },
            lastBattles: {
                remember: (name, { name: fileName }) => {
                    remembered.push([name, fileName]);
                    return Promise.reject(new Error('No space'));
                },
            },
            logger: silentLogger,
            appVersion: '0.1.0',
        });
        return { editor, steps, remembered };
    }
    const fileOf = (run: (step: string) => Promise<void>): WritableFile => ({
        name: 'test.battle',
        requestAccess: () => run('ask'),
        write: () => run('write'),
    });

    it('asks for permission before packing, while the click still counts', async () => {
        const { editor, steps } = createFileEditor(
            fileOf((step) => {
                steps.push(step);
                return Promise.resolve();
            }),
        );
        expect(await editor.save()).toBe('saved');
        expect(steps).toEqual(['ask', 'pack', 'write']);
    });

    it('adds the battle to the last ones, but does not depend on that', async () => {
        const { editor, remembered } = createFileEditor(fileOf(() => Promise.resolve()));
        editor.updateBattle({ name: 'Renamed' });
        expect(await editor.save()).toBe('saved');
        expect(remembered).toEqual([['Renamed', 'test.battle']]);
    });

    it.each(['ask', 'write'])('offers a new location if the file cannot be used (%s)', async (broken) => {
        const working = fileOf(() => Promise.resolve());
        const { editor, steps } = createFileEditor(
            fileOf((step) => (step === broken ? Promise.reject(new Error('Gone')) : Promise.resolve())),
            working,
        );
        editor.updateBattle({ name: 'Changed' });
        expect(await editor.save()).toBe('failed');
        expect(steps).not.toContain('choose location');
        expect(editor.store.getState().hasUnsavedChanges).toBe(true);

        expect(await editor.save()).toBe('saved');
        expect(steps).toContain('choose location');
        expect(editor.store.getState().hasUnsavedChanges).toBe(false);
    });
});

describe('zip files', () => {
    it('have a fingerprint that only depends on their content', async () => {
        const entries = [
            { path: 'battle.json', content: '{}' },
            { path: 'assets/a.png', content: new Blob(['picture']) },
        ];
        const open = async (list: typeof entries) =>
            (await zipArchiveFormat.open(await zipArchiveFormat.pack(list), 'x')).fingerprint;
        const fingerprint = await open(entries);
        expect(fingerprint).toMatch(/^[0-9a-f]{64}$/);
        expect(await open([...entries].reverse())).toBe(fingerprint);
        expect(await open([entries[0]!, { ...entries[1]!, content: new Blob(['Picture']) }])).not.toBe(
            fingerprint,
        );
    });

    it('are refused if they are no zip files', async () => {
        await expect(zipArchiveFormat.open(new Blob(['nothing']), 'x.battle')).rejects.toMatchObject({
            code: 'notABattle',
            file: 'x.battle',
        });
    });
});
