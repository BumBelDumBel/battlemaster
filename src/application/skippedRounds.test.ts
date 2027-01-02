import { beforeEach, expect, it } from 'vitest';
import { emptyDraft, filesOf } from '@/application/editing/draft.ts';
import { gameSchema, type Game, type RapidRound } from '@/games/quick-succession/logic/schema.ts';
import { logic } from '@/games/quick-succession/logic/index.ts';
import { readProgress, type Progress } from '@/domain/files/progressFile.ts';
import { loadBattle } from './battle/loadBattle.ts';
import type { AnyGameLogic } from './gameModules/gameLogic.ts';
import { ANNOUNCEMENT_MS, HostSession } from './hosting/HostSession.ts';
import { PlayerSession } from './playing/PlayerSession.ts';
import { JoinAttempts } from './playing/JoinAttempts.ts';
import {
    FakeNetwork,
    FakeSystem,
    jsonArchiveFormat,
    MemoryBackups,
    MemoryBattleFiles,
    settle,
    silentLogger,
} from '@/testing/fakes.ts';

/** Rounds of a game for which nothing is left, as earlier rounds have used up what they share. */

const catalog = { find: (type: string) => (type === logic.type ? (logic as AnyGameLogic) : undefined) };
const ONLY_SHARED: RapidRound = {
    kind: 'rapid',
    questions: [],
    end: { type: 'pool' },
    nothingLeft: 'everyone',
};
const OWN: RapidRound = { ...ONLY_SHARED, questions: [{ text: 'Own question', answer: true }] };

let system: FakeSystem;
let network: FakeNetwork;
let backups: MemoryBackups;

beforeEach(() => {
    system = new FakeSystem();
    network = new FakeNetwork();
    backups = new MemoryBackups();
});

async function startedBattle(rounds: RapidRound[], resume: Progress | null = null) {
    const game: Game = gameSchema.parse({
        ...logic.createGame('Quick'),
        rounds,
        pool: { rapidQuestions: [{ text: 'Shared question', answer: true }] },
    });
    const draft = emptyDraft('battle-id', 'Test battle');
    const entry = {
        key: '',
        logic: logic as AnyGameLogic,
        game,
        skinCss: null,
        roundKeys: [],
        assets: new Map(),
    };
    const file = await jsonArchiveFormat.pack(filesOf({ ...draft, games: [entry] }, '0.1.0', new Date(0)));
    const battle = await loadBattle(file, 'test.battle', jsonArchiveFormat, catalog);
    const host = new HostSession(
        { battle, hostName: 'Quizmaster', resume, progressFile: null },
        { network, backups, system, logger: silentLogger },
    );
    host.open();
    await settle();
    for (const username of ['Alice', 'Bob']) {
        const player = new PlayerSession(
            { joinCode: host.store.getState().joinCode ?? '', username, playerId: `secret-${username}` },
            {
                network,
                battleFiles: new MemoryBattleFiles(),
                archiveFormat: jsonArchiveFormat,
                catalog,
                system,
                logger: silentLogger,
                attempts: new JoinAttempts(system.uuid()),
            },
        );
        player.connect();
        await settle();
        await player.chooseFile(file, 'test.battle');
        player.setReady(true);
        await settle();
    }
    host.startBattle();
    await system.advance(ANNOUNCEMENT_MS);
    return host;
}

/** What was saved last. */
const saved = async () => readProgress((await backups.find('battle-id')) ?? '', 'progress.bpg');
const gameOf = (host: HostSession) => host.store.getState().view.game;
const codesOf = (host: HostSession) => host.store.getState().log.map(({ code }) => code);

/** Starts the next round, and waits until nothing is left. */
async function playRound(host: HostSession) {
    host.moveOn();
    host.gameAction({ type: 'start' });
    await system.advance(3000);
    while (!host.store.getState().view.roundFinished) await system.advance(1000);
}

it('skips them, and does not count them', async () => {
    const host = await startedBattle([ONLY_SHARED, ONLY_SHARED, OWN, ONLY_SHARED]);
    expect(gameOf(host)).toMatchObject({ roundNumber: 1, roundCount: 4 });
    await playRound(host);
    expect(gameOf(host)).toMatchObject({ roundIndex: 0, roundNumber: 1, roundCount: 2 });
    await playRound(host);
    expect(gameOf(host)).toMatchObject({ roundIndex: 2, roundNumber: 2, roundCount: 2 });
    expect(host.store.getState().nextStep).toBe('finishGame');
    expect(host.store.getState().log).toContainEqual(
        expect.objectContaining({ code: 'roundsSkipped', values: { count: 1 } }),
    );
});

it('ends the game with the usual rules if no other round is left', async () => {
    const host = await startedBattle([ONLY_SHARED, ONLY_SHARED]);
    await playRound(host);
    expect(host.store.getState().nextStep).toBe('finishGame');
    host.moveOn();
    // Both have got the points of the only round.
    expect(host.store.getState().tie).toMatchObject({ scope: 'game', candidates: ['p1', 'p2'] });
});

it('remembers the position and the skipped rounds when the battle is resumed', async () => {
    const rounds = [ONLY_SHARED, ONLY_SHARED, OWN, OWN];
    const host = await startedBattle(rounds);
    await playRound(host);
    await settle();
    const afterFirst = await saved();
    host.moveOn();
    await settle();
    const inThird = await saved();
    host.close();
    expect(afterFirst.currentGame).toMatchObject({ moduleState: { poolPosition: 1 } });
    expect(inThird.currentGame).toMatchObject({ roundIndex: 2, skippedRounds: [1] });

    for (const progress of [afterFirst, inThird]) {
        const resumed = await startedBattle(rounds, progress);
        expect(gameOf(resumed)).toMatchObject({ roundIndex: 2, roundNumber: 2, roundCount: 3 });
        // Only what was not logged before.
        expect(codesOf(resumed).filter((code) => code === 'roundsSkipped')).toHaveLength(1);
        resumed.close();
    }
});
