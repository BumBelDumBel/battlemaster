import { describe, expect, it } from 'vitest';
import { isSafeAssetPath, readBattleJson } from './battleFile.ts';
import { FileFormatError, migrate, readFormatVersion } from './fileFormat.ts';
import { checkProgressFits, readProgress, type Progress } from './progressFile.ts';
import { listSkinAssets, resolveSkin } from './skin.ts';

const battleJson = {
    formatVersion: 1,
    id: 'battle-id',
    name: 'Battle',
    playersMin: 2,
    playersMax: 8,
    winCondition: { type: 'firstToReach', value: 6 },
    pointAllocation: 'constant',
    games: [{ gameType: 'simple-question-answer' }],
};

function errorOf(run: () => unknown): FileFormatError {
    try {
        run();
    } catch (error) {
        if (error instanceof FileFormatError) return error;
    }
    throw new Error('Expected a FileFormatError');
}

describe('battle.json', () => {
    it('fills optional fields', () => {
        const { battle } = readBattleJson(JSON.stringify(battleJson));
        expect(battle).toMatchObject({ description: '', assets: {} });
    });

    it('names the field that is wrong', () => {
        const read = (changes: object) => () => readBattleJson(JSON.stringify({ ...battleJson, ...changes }));
        expect(errorOf(read({ name: 5 }))).toMatchObject({ code: 'invalidField', field: 'name' });
        expect(errorOf(read({ winCondition: { type: 'bestOf' } })).field).toBe('winCondition.value');
        expect(errorOf(read({ games: [{ gameType: 1 }] })).field).toBe('games[0].gameType');
        expect(errorOf(read({ playersMin: 9 })).field).toBe('playersMin');
        expect(errorOf(read({ assets: { logo: '../battle.json' } })).field).toBe('assets.logo');
        expect(errorOf(read({ formatVersion: undefined })).field).toBe('formatVersion');
    });

    it('refuses broken files and newer versions', () => {
        expect(errorOf(() => readBattleJson('{'))).toMatchObject({ code: 'notJson', file: 'battle.json' });
        expect(errorOf(() => readBattleJson('null')).code).toBe('invalidField');
        const newer = JSON.stringify({ ...battleJson, formatVersion: 11 });
        expect(errorOf(() => readBattleJson(newer)).code).toBe('newerVersion');
    });

    it('still opens files of version 1', () => {
        const { battle, formatVersion } = readBattleJson(JSON.stringify(battleJson));
        expect(formatVersion).toBe(1);
        expect(battle).toMatchObject({ formatVersion: 10, name: 'Battle' });
    });

    it('converts old versions step by step', () => {
        const steps = [(data: unknown) => [data, 'to 2'], (data: unknown) => [data, 'to 3']];
        expect(migrate('v1', 1, steps)).toEqual([['v1', 'to 2'], 'to 3']);
        expect(migrate('v2', 2, steps)).toEqual(['v2', 'to 3']);
        expect(migrate('v3', 3, steps)).toBe('v3');
        expect(readFormatVersion({ formatVersion: 2 }, 'file', 3)).toBe(2);
    });

    it('keeps assets inside of their folder', () => {
        expect(['a.png', 'fonts/a.woff2', 'a b.png'].every(isSafeAssetPath)).toBe(true);
        expect(['', '/a', '../a', 'a/../b', './a', 'a//b', 'a\\b', 'C:a'].some(isSafeAssetPath)).toBe(false);
    });
});

describe('progress file', () => {
    const progress: Progress = {
        formatVersion: 3,
        battleId: 'battle-id',
        battleName: 'Battle',
        fingerprint: 'abc',
        joinCode: 'K7RX2P',
        savedAt: '2026-12-24T20:15:00Z',
        phase: 'inGame',
        players: [{ id: 'x', name: 'Alice', battlePoints: 0 }],
        finishedGames: [],
        currentGame: { index: 0, roundIndex: 1, roundPoints: { x: 1 }, moduleState: null },
        log: [{ time: 1, kind: 'players', code: 'joined', players: ['Alice'] }],
    };
    const battle = { id: 'battle-id', fingerprint: 'abc', roundCounts: [2, 1], tiebreakerCount: 0 };
    const check = (changes: Partial<Progress>) =>
        errorOf(() => checkProgressFits({ ...progress, ...changes }, battle, 'p.bpg'));

    it('cannot be used if it is older, and can contain negative round points', () => {
        const read = (changes: object) => readProgress(JSON.stringify({ ...progress, ...changes }), 'p.bpg');
        expect(errorOf(() => read({ formatVersion: 2, log: undefined })).code).toBe('olderVersion');
        const currentGame = { ...progress.currentGame, roundPoints: { x: -2 } };
        expect(read({ currentGame }).currentGame?.roundPoints).toEqual({ x: -2 });
        expect(errorOf(() => read({ players: [{ id: 'x', name: 'A', battlePoints: -1 }] })).code).toBe(
            'invalidField',
        );
    });

    it('can be read', () => {
        expect(readProgress(JSON.stringify(progress), 'p.bpg')).toEqual(progress);
        expect(() => checkProgressFits(progress, battle, 'p.bpg')).not.toThrow();
    });

    it('is refused if it does not fit to the battle', () => {
        expect(check({ battleId: 'other' }).code).toBe('wrongBattle');
        expect(check({ fingerprint: 'other' }).code).toBe('battleChanged');
        expect(check({ phase: 'finished' }).code).toBe('alreadyFinished');
    });

    it('is refused if it points to games or rounds that do not exist', () => {
        const at = (index: number, roundIndex: number, moveOnPending?: boolean) =>
            check({ currentGame: { ...progress.currentGame!, index, roundIndex, moveOnPending } }).field;
        expect(at(1, 0)).toBe('currentGame.index');
        expect(at(0, 2)).toBe('currentGame.roundIndex');
        expect(at(0, 0, true)).toBe('currentGame.roundIndex');
        expect(check({ currentGame: undefined }).field).toBe('currentGame.index');
        expect(check({ phase: 'gameResults' }).field).toBe('finishedGames');
    });

    it('can skip games only for the tiebreaker game', () => {
        const three = { ...battle, roundCounts: [1, 1, 1], tiebreakerCount: 1 };
        const finished = { winners: ['x'], battlePoints: 1, roundPoints: { x: 1 } };
        const fits = (changes: Partial<Progress>) => () =>
            checkProgressFits({ ...progress, ...changes }, three, 'p.bpg');
        const inGame = (index: number) =>
            fits({
                finishedGames: [finished],
                currentGame: { ...progress.currentGame!, index, roundIndex: 0 },
            });
        expect(inGame(1)).not.toThrow();
        expect(inGame(2)).not.toThrow();
        expect(inGame(0)).toThrow();
        expect(inGame(3)).toThrow();
        const results = (...indices: (number | undefined)[]) =>
            fits({
                phase: 'gameResults',
                finishedGames: indices.map((index) => ({
                    ...finished,
                    ...(index !== undefined && { index }),
                })),
            });
        expect(results(undefined, 2)).not.toThrow();
        expect(results(1)).toThrow();
        expect(results(2, undefined)).toThrow();
        expect(results(undefined, 3)).toThrow();
    });

    it('may point behind the last round if the host has not moved on yet', () => {
        const currentGame = { ...progress.currentGame!, roundIndex: 2, moveOnPending: true };
        expect(() => checkProgressFits({ ...progress, currentGame }, battle, 'p.bpg')).not.toThrow();
    });
});

describe('skins', () => {
    const css = `
        @import "https://example.com/a.css";
        @font-face { src: url("assets/fonts/a.woff2"); }
        .a { background: url(assets/b%20c.png) }
        .b { background: url('https://example.com/spy.png') }
        .c { background: url(assets/missing.png) }
        .d { background: url(data:image/png;base64,AAAA) }
        /* url(assets/comment.png) */`;

    it('lists all used files', () => {
        expect(listSkinAssets(css)).toEqual(['fonts/a.woff2', 'b c.png', 'missing.png']);
    });

    it('only keeps addresses of files that are part of the battle', () => {
        const resolved = resolveSkin(css, (path) => (path === 'missing.png' ? undefined : `blob:${path}`));
        expect(resolved).toContain('url("blob:fonts/a.woff2")');
        expect(resolved).toContain('url("blob:b c.png")');
        expect(resolved).toContain('url(data:image/png;base64,AAAA)');
        expect(resolved).not.toContain('example.com');
        expect(resolved).not.toContain('missing.png');
    });
});
