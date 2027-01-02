import { beforeEach, describe, expect, it } from 'vitest';
import type { Progress } from '@/domain/files/progressFile.ts';
import { logic } from '@/games/simple-question-answer/logic/index.ts';
import type { HostAction, PlayerAction } from '@/games/simple-question-answer/logic/round.ts';
import type { Game, Round } from '@/games/simple-question-answer/logic/schema.ts';
import { en } from '@/presentation/i18n/en.ts';
import {
    FakeNetwork,
    FakeSystem,
    jsonArchiveFormat,
    MemoryBackups,
    MemoryBattleFiles,
    settle,
    silentLogger,
} from '@/testing/fakes.ts';
import { loadBattle, type LoadedBattle } from './battle/loadBattle.ts';
import { openForHosting, readFittingProgress } from './battle/openBattle.ts';
import { emptyDraft, filesOf } from './editing/draft.ts';
import type { AnyGameLogic } from './gameModules/gameLogic.ts';
import { BATTLE_EVENTS } from './hosting/battleEvents.ts';
import { ANNOUNCEMENT_MS, HostSession, SILENCE_LIMIT_MS } from './hosting/HostSession.ts';
import { JoinAttempts } from './playing/JoinAttempts.ts';
import { PlayerSession } from './playing/PlayerSession.ts';
import type { WritableFile } from './ports/files.ts';

/** Host and players together, only without a real network and browser. */

const catalog = { find: (type: string) => (type === logic.type ? (logic as AnyGameLogic) : undefined) };

const question = [{ type: 'text', value: 'Question?' }] as const;
const buzzerRound: Round = {
    question: [...question],
    answerType: { type: 'buzzer', openAgain: true, bannedAfterWrong: true },
    answer: 'Solution',
};
const inputRound: Round = { question: [...question], answerType: { type: 'input' }, answer: 'Solution' };

let system: FakeSystem;
let network: FakeNetwork;
let backups: MemoryBackups;

beforeEach(() => {
    system = new FakeSystem();
    network = new FakeNetwork();
    backups = new MemoryBackups();
});

async function battleFile(
    games: Round[][],
    id = 'battle-id',
    tiebreakerCount = 0,
    tiebreakerGames = 0,
): Promise<Blob> {
    const draft = emptyDraft(id, 'Test battle');
    return jsonArchiveFormat.pack(
        filesOf(
            {
                ...draft,
                battle: { ...draft.battle, playersMax: 3, tiebreakerCount: tiebreakerGames },
                games: games.map((rounds, index) => {
                    const game: Game = { ...logic.createGame(`Game ${index + 1}`), rounds, tiebreakerCount };
                    return { key: '', logic: logic, game, skinCss: null, roundKeys: [], assets: new Map() };
                }),
            },
            '0.1.0',
            new Date(0),
        ),
    );
}

async function hostBattle(
    file: Blob,
    options: { resume?: Progress | null; progressFile?: WritableFile } = {},
): Promise<HostSession> {
    const battle = await loadBattle(file, 'test.battle', jsonArchiveFormat, catalog);
    const { resume = null, progressFile = null } = options;
    const host = new HostSession(
        { battle, hostName: 'Quizmaster', resume, progressFile },
        { network, backups, system, logger: silentLogger },
    );
    host.open();
    await settle();
    return host;
}

async function join(
    host: { store: { getState(): { joinCode: string | null } } },
    username: string,
    {
        playerId = `secret-${username}`,
        battleFiles = new MemoryBattleFiles(),
        attempts = new JoinAttempts(system.uuid()),
    } = {},
): Promise<PlayerSession> {
    const player = new PlayerSession(
        { joinCode: host.store.getState().joinCode ?? '', username, playerId },
        {
            network,
            battleFiles,
            archiveFormat: jsonArchiveFormat,
            catalog,
            system,
            logger: silentLogger,
            attempts,
        },
    );
    player.connect();
    await settle();
    return player;
}

async function getReady(player: PlayerSession, file: Blob): Promise<void> {
    await player.chooseFile(file, 'test.battle');
    player.setReady(true);
    await settle();
}

/** From the announcement of a game into the round that comes next. */
async function startRound(host: HostSession): Promise<void> {
    await system.advance(ANNOUNCEMENT_MS);
    host.moveOn();
    await settle();
}

/** A running battle in its first round. */
async function startedBattle(
    games: Round[][],
    names = ['Alice', 'Bob'],
    tiebreakerCount = 0,
    tiebreakerGames = 0,
) {
    const file = await battleFile(games, undefined, tiebreakerCount, tiebreakerGames);
    const host = await hostBattle(file);
    const players: PlayerSession[] = [];
    for (const name of names) {
        const player = await join(host, name);
        await getReady(player, file);
        players.push(player);
    }
    host.startBattle();
    await startRound(host);
    const [alice, bob] = players;
    if (!alice || !bob) throw new Error('Two players are needed');
    return { file, host, alice, bob, players };
}

const view = (session: PlayerSession | HostSession) => {
    const current = session.store.getState().view;
    if (!current) throw new Error('There is no view yet');
    return current;
};
const status = (player: PlayerSession) => player.store.getState().status;
const doHost = async (host: HostSession, action: HostAction) => {
    host.gameAction(action);
    await settle();
};
const doPlayer = async (player: PlayerSession, action: PlayerAction) => {
    player.gameAction(action);
    await settle();
};

/** The given player wins a buzzer round. */
async function winRound(host: HostSession, player: PlayerSession): Promise<void> {
    await doPlayer(player, { type: 'buzz', opening: 1 });
    await doHost(host, { type: 'judgeBuzz', correct: true });
}

describe('lobby', () => {
    it('only lets players get ready with the correct file', async () => {
        const file = await battleFile([[buzzerRound]]);
        const host = await hostBattle(file);
        const alice = await join(host, 'Alice');
        expect(status(alice)).toEqual({ type: 'connected' });
        expect(alice.store.getState().file.type).toBe('missing');

        alice.setReady(true);
        await settle();
        expect(view(host).players[0]).toMatchObject({ fileLoaded: false, ready: false });

        await alice.chooseFile(await battleFile([[inputRound]]), 'other.battle');
        expect(alice.store.getState().file.type).toBe('different');
        await getReady(alice, file);
        expect(view(host).players[0]).toMatchObject({ fileLoaded: true, ready: true });

        alice.setReady(false);
        await settle();
        expect(view(host).players[0]?.ready).toBe(false);
    });

    it('can be started when enough players are ready', async () => {
        const file = await battleFile([[buzzerRound]]);
        const host = await hostBattle(file);
        const canStart = () => host.store.getState().canStart;
        await getReady(await join(host, 'Alice'), file);
        expect(canStart()).toBe(false); // at least 2 players are needed
        const bob = await join(host, 'Bob');
        expect(canStart()).toBe(false);
        await getReady(bob, file);
        expect(canStart()).toBe(true);
    });

    it('refuses players with a reason', async () => {
        const host = await hostBattle(await battleFile([[buzzerRound]]));
        const alice = await join(host, 'Alice');
        expect(status(await join(host, ' aLICE ', { playerId: 'x' }))).toEqual({
            type: 'refused',
            reason: 'usernameTaken',
        });
        await join(host, 'Bob');
        const carol = await join(host, 'Carol');
        expect(status(await join(host, 'Dave'))).toEqual({ type: 'refused', reason: 'battleFull' });

        host.removePlayer(view(carol).you ?? '');
        await settle();
        expect(status(carol)).toEqual({ type: 'removed' });
        expect(status(await join(host, 'Carol'))).toEqual({ type: 'refused', reason: 'removed' });
        expect(view(alice).players.map(({ name }) => name)).toEqual(['Alice', 'Bob']);
    });

    it('tells players if there is no battle with their code', async () => {
        const player = await join({ store: { getState: () => ({ joinCode: 'AAAAAA' }) } }, 'Alice');
        expect(status(player)).toEqual({ type: 'refused', reason: 'battleNotFound' });
    });

    it('refuses other versions of the app, even if their messages look different', async () => {
        const host = await hostBattle(await battleFile([[buzzerRound]]));
        const connection = await network.join(host.store.getState().joinCode ?? '');
        const received: string[] = [];
        connection.onMessage((text) => received.push(text));
        connection.send(JSON.stringify({ type: 'join', protocolVersion: 99, somethingNew: true }));
        await settle();
        expect(received.map((text) => JSON.parse(text) as unknown)).toEqual([
            { type: 'refused', reason: 'differentVersion' },
        ]);
    });

    it('forgets players who leave, and closes for everyone if the host leaves', async () => {
        const host = await hostBattle(await battleFile([[buzzerRound]]));
        const alice = await join(host, 'Alice');
        const bob = await join(host, 'Bob');
        alice.leave();
        await settle();
        expect(view(bob).players.map(({ name }) => name)).toEqual(['Bob']);
        host.close();
        await settle();
        expect(status(bob)).toEqual({ type: 'closed' });
    });

    it('replaces the older connection of the same player', async () => {
        const host = await hostBattle(await battleFile([[buzzerRound]]));
        const first = await join(host, 'Alice');
        const second = await join(host, 'Alice');
        expect(status(first)).toEqual({ type: 'replaced' });
        expect(status(second)).toEqual({ type: 'connected' });
        expect(view(host).players).toHaveLength(1);
    });

    it('ignores a late attempt after the player has pressed connect again', async () => {
        const host = await hostBattle(await battleFile([[buzzerRound]]));
        const page = new JoinAttempts('page');
        network.isSlow = true;
        const first = await join(host, 'Alice', { attempts: page });
        await system.advance(SILENCE_LIMIT_MS + 1000);
        expect(status(first)).toEqual({ type: 'refused', reason: 'unavailable' });

        network.isSlow = false;
        const second = await join(host, 'Alice', { attempts: page });
        await network.deliverLate();
        expect(status(second)).toEqual({ type: 'connected' });
        expect(view(host).players).toHaveLength(1);

        // Nor does it bring back a player who has left.
        network.isSlow = true;
        await join(host, 'Alice', { attempts: page });
        network.isSlow = false;
        (await join(host, 'Alice', { attempts: page })).leave();
        await settle();
        const count = view(host).players.length;
        await network.deliverLate();
        expect([count, view(host).players.length]).toEqual([0, 0]);
    });
});

describe('battle', () => {
    it('explains the game before anyone sees the first question', async () => {
        const file = await battleFile([[buzzerRound]]);
        const host = await hostBattle(file);
        const alice = await join(host, 'Alice');
        await getReady(alice, file);
        await getReady(await join(host, 'Bob'), file);
        host.startBattle();
        await system.advance(ANNOUNCEMENT_MS);
        expect(view(alice)).toMatchObject({ phase: 'intro', round: null });
        expect(host.store.getState()).toMatchObject({ round: null, nextStep: 'startRound' });

        // It only goes on when the host wants it to.
        await system.advance(10 * ANNOUNCEMENT_MS);
        await doPlayer(alice, { type: 'buzz', opening: 1 });
        expect(view(alice).phase).toBe('intro');
        host.moveOn();
        await settle();
        expect(alice.store.getState()).toMatchObject({ view: { phase: 'round' }, round: { buzzedBy: null } });
    });

    it('can be played from start to end', async () => {
        const { host, alice, bob } = await startedBattle([[buzzerRound, inputRound], [buzzerRound]]);
        expect(view(alice)).toMatchObject({ phase: 'round', game: { name: 'Game 1', roundCount: 2 } });

        await winRound(host, alice);
        expect(view(bob).players[0]).toMatchObject({ name: 'Alice', roundPoints: 1 });
        host.moveOn();
        await settle();
        await doPlayer(bob, { type: 'answer', answer: { text: 'solution' } });
        await doHost(host, { type: 'closeAnswering' });
        await doHost(host, { type: 'showSolution' });
        await doHost(host, { type: 'confirm' });

        host.moveOn();
        expect(host.store.getState().tie).toEqual({ scope: 'game', candidates: ['p1', 'p2'] });
        host.resolveTie(['p2']);
        await settle();
        expect(view(bob)).toMatchObject({
            phase: 'gameResults',
            finishedGames: [{ name: 'Game 1', winners: ['p2'], battlePoints: 1 }],
            game: { gamesLeft: 1 },
        });

        host.moveOn();
        await startRound(host);
        await winRound(host, bob);
        host.moveOn();
        await settle();
        expect(view(alice)).toMatchObject({ phase: 'battleResults', winners: ['p2'] });
        expect(backups.saved.at(-1)?.phase).toBe('finished');

        // The others can still look at the results after the host has left.
        host.close();
        await settle();
        expect(view(alice).phase).toBe('battleResults');
    });

    it('measures how long each round takes until it is finished', async () => {
        const { host } = await startedBattle([[buzzerRound, inputRound]]);
        const time = () => host.store.getState().roundTime;
        const start = system.now();
        expect(time()).toEqual({ since: start, until: null });
        await system.advance(3000);
        host.gameAction({ type: 'endRound' } satisfies HostAction);
        expect(time()).toEqual({ since: start, until: start + 3000 });
        await system.advance(3000);
        host.correctPoints('roundPoints', 'p1', 1);
        expect(time()).toEqual({ since: start, until: start + 3000 });
        host.moveOn();
        expect(time()).toEqual({ since: start + 6000, until: null });
        host.gameAction({ type: 'endRound' } satisfies HostAction);
        host.moveOn();
        expect(time()).toBeNull();
    });

    it('never tells secrets to players', async () => {
        const { host, alice } = await startedBattle([[inputRound]]);
        const received = () => network.connections[1]?.received ?? [];
        // Bob does not even notice that somebody is typing.
        const count = received().length;
        await doPlayer(alice, { type: 'draft', answer: { text: 'my secret answer' } });
        expect(host.store.getState().round).toMatchObject({ drafts: { p1: { text: 'my secret answer' } } });
        expect(received()).toHaveLength(count);
        await doPlayer(alice, { type: 'answer', answer: { text: 'my secret answer' } });
        await doHost(host, { type: 'closeAnswering' });
        const toBob = received().join();
        expect(toBob).toContain('"closed"');
        expect(toBob).not.toMatch(/my secret answer|Solution|secret-Alice/);
    });

    it('ignores invalid messages and those of another round', async () => {
        const { host, bob } = await startedBattle([[buzzerRound, buzzerRound]]);
        await winRound(host, bob);
        host.moveOn();
        const before = host.store.getState().round;
        const connection = network.connections[0];
        const action = { type: 'buzz', opening: 1 };
        connection?.send(JSON.stringify({ type: 'gameAction', gameIndex: 0, roundIndex: 0, action }));
        connection?.send(JSON.stringify({ type: 'gameAction', gameIndex: 0, roundIndex: 1, action: 'x' }));
        connection?.send('no JSON');
        await settle();
        expect(host.store.getState().round).toBe(before);
    });

    it('measures the ping', async () => {
        const { host, alice } = await startedBattle([[buzzerRound]]);
        expect(host.store.getState().pings).toEqual({ p1: 0, p2: 0 });
        expect(alice.store.getState().ping).toBe(0);
    });
});

describe('reconnecting', () => {
    it('brings a player back into the current round', async () => {
        const { file, host, alice, bob } = await startedBattle([[inputRound]]);
        await doPlayer(alice, { type: 'answer', answer: { text: 'mine' } });
        alice.leave();
        await settle();
        expect(view(bob).players[0]).toMatchObject({ name: 'Alice', connected: false });

        const battleFiles = new MemoryBattleFiles();
        battleFiles.files.set(host.battle.fingerprint, file);
        const back = await join(host, 'Renamed', { playerId: 'secret-Alice', battleFiles });
        await settle();
        expect(back.store.getState()).toMatchObject({
            status: { type: 'connected' },
            file: { type: 'loaded' },
            round: { ownAnswer: { text: 'mine' } },
        });
        expect(view(back).players[0]).toMatchObject({ name: 'Alice', connected: true, fileLoaded: true });
    });

    it('happens automatically after the connection was lost', async () => {
        const { host, alice } = await startedBattle([[buzzerRound]]);
        network.connections[0]?.close();
        await settle();
        expect(status(alice)).toEqual({ type: 'reconnecting' });
        await system.advance(2000);
        expect(status(alice)).toEqual({ type: 'connected' });
        expect(view(host).players[0]).toMatchObject({ connected: true, fileLoaded: true });
    });

    it('notices when the other side is silent', async () => {
        const { host, alice } = await startedBattle([[buzzerRound]]);
        const line = network.connections[0];
        if (line?.other) line.isSilent = line.other.isSilent = true;
        await system.advance(SILENCE_LIMIT_MS - 3000);
        expect(view(host).players[0]?.connected).toBe(true);
        await system.advance(8000);
        expect(network.connections).toHaveLength(3);
        expect(status(alice)).toEqual({ type: 'connected' });
        expect(view(host).players[0]?.connected).toBe(true);
    });

    it('ignores an attempt that arrives after a newer one', async () => {
        const { host, alice } = await startedBattle([[buzzerRound]]);
        network.isSlow = true;
        network.connections[0]?.close();
        await system.advance(2000);
        expect(network.connections).toHaveLength(3);

        // The host does not answer, so the player gives up this connection and tries another one.
        network.isSlow = false;
        await system.advance(SILENCE_LIMIT_MS + 4000);
        expect(network.connections).toHaveLength(4);
        expect(status(alice)).toEqual({ type: 'connected' });

        await network.deliverLate();
        expect(status(alice)).toEqual({ type: 'connected' });
        expect(view(host).players[0]).toMatchObject({ connected: true, fileLoaded: true });
    });

    it('is not possible for strangers', async () => {
        const { host } = await startedBattle([[buzzerRound]]);
        expect(status(await join(host, 'Carol'))).toEqual({ type: 'refused', reason: 'battleRunning' });
    });

    it('asks the host if a known name comes back with a new id', async () => {
        const { host, alice } = await startedBattle([[buzzerRound]]);
        alice.leave();
        await settle();
        const wrong = await join(host, 'alice', { playerId: 'stranger' });
        expect(status(wrong)).toEqual({ type: 'waitingForHost' });
        host.answerClaim(host.store.getState().claims[0]?.id ?? '', false);
        await settle();
        expect(status(wrong)).toEqual({ type: 'refused', reason: 'usernameTaken' });

        const right = await join(host, 'alice', { playerId: 'new browser' });
        expect(host.store.getState().claims).toMatchObject([{ name: 'Alice' }]);
        host.answerClaim(host.store.getState().claims[0]?.id ?? '', true);
        await settle();
        expect(status(right)).toEqual({ type: 'connected' });
        expect(view(right).you).toBe('p1');
        expect(backups.saved.at(-1)?.players[0]?.id).toBe('new browser');
    });
});

describe('resuming', () => {
    async function resumeLatest(file: Blob, battle: LoadedBattle) {
        const text = await backups.find('battle-id');
        const progress = readFittingProgress(text ?? '', 'progress.bpg', battle);
        return hostBattle(file, { resume: progress });
    }

    it('continues at the start of the interrupted round with the same code', async () => {
        const { file, host, alice, bob } = await startedBattle([[buzzerRound, inputRound]]);
        const code = host.store.getState().joinCode;
        await winRound(host, bob);
        host.correctPoints('battlePoints', 'p1', 1);
        host.moveOn();
        await settle();
        await doPlayer(alice, { type: 'answer', answer: { text: 'lost' } });
        host.close();
        await settle();

        const resumed = await resumeLatest(file, host.battle);
        expect(resumed.store.getState().joinCode).toBe(code);
        expect(view(resumed)).toMatchObject({
            phase: 'lobby',
            resumed: true,
            players: [
                { name: 'Alice', connected: false, battlePoints: 1 },
                { name: 'Bob', connected: false },
            ],
        });
        expect(status(await join(resumed, 'Carol'))).toEqual({ type: 'refused', reason: 'battleRunning' });

        const backAgain = await join(resumed, 'Bob');
        expect(resumed.store.getState().canStart).toBe(false);
        await getReady(backAgain, file);
        expect(resumed.store.getState().canStart).toBe(true); // Alice may come back later
        resumed.startBattle();
        await system.advance(ANNOUNCEMENT_MS);
        // Nobody is thrown right back into a question.
        expect(view(backAgain)).toMatchObject({ phase: 'intro', game: { roundIndex: 1 }, round: null });
        resumed.moveOn();
        await settle();
        expect(view(backAgain)).toMatchObject({
            phase: 'round',
            game: { roundIndex: 1 },
            players: [
                { battlePoints: 1, roundPoints: 0 },
                { battlePoints: 0, roundPoints: 1 },
            ],
        });
        expect(backAgain.store.getState().round).toMatchObject({ step: 'answering', answered: [] });
    });

    it('still ends the game if the host had not moved on from the last round', async () => {
        const { file, host, bob } = await startedBattle([[buzzerRound], [buzzerRound]]);
        await winRound(host, bob);
        host.close();
        await settle();
        const resumed = await resumeLatest(file, host.battle);
        await getReady(await join(resumed, 'Bob'), file);
        resumed.startBattle();
        expect(view(resumed)).toMatchObject({ phase: 'gameResults', finishedGames: [{ winners: ['p2'] }] });
    });

    it('continues with an interrupted tiebreaker, and keeps the choice before it', async () => {
        const { file, host } = await startedBattle([[buzzerRound, inputRound]], undefined, 1);
        await doHost(host, { type: 'endRound' });
        expect(host.store.getState().nextStep).toBe('startTiebreaker');
        host.close();
        await settle();

        const before = await resumeLatest(file, host.battle);
        await getReady(await join(before, 'Bob'), file);
        before.startBattle();
        expect(view(before)).toMatchObject({ phase: 'round', roundFinished: true });
        expect(before.store.getState().nextStep).toBe('startTiebreaker');
        before.moveOn();
        await settle();
        expect(view(before)).toMatchObject({ game: { roundIndex: 1, roundCount: 1, tiebreakerIndex: 0 } });
        before.close();
        await settle();

        const during = await resumeLatest(file, host.battle);
        const bob = await join(during, 'Bob');
        await getReady(bob, file);
        during.startBattle();
        await startRound(during);
        expect(view(bob)).toMatchObject({ phase: 'round', game: { tiebreakerIndex: 0 } });
    });

    it('keeps the choice before a tiebreaker game, and continues with it', async () => {
        const { file, host, bob } = await startedBattle([[buzzerRound], [buzzerRound]], undefined, 0, 1);
        await doHost(host, { type: 'endRound' });
        host.moveOn();
        host.resolveTie(host.store.getState().tie?.candidates.slice() ?? []);
        await settle();
        expect(host.store.getState().nextStep).toBe('startTiebreakerGame');
        host.close();
        await settle();

        const before = await resumeLatest(file, host.battle);
        await getReady(await join(before, 'Bob'), file);
        before.startBattle();
        expect(view(before)).toMatchObject({ phase: 'gameResults', game: { gamesLeft: 0 } });
        expect(before.store.getState().nextStep).toBe('startTiebreakerGame');
        before.moveOn();
        await startRound(before);
        expect(view(before)).toMatchObject({ game: { index: 1, isTiebreaker: true, name: 'Game 2' } });
        before.close();
        await settle();

        const during = await resumeLatest(file, host.battle);
        const again = await join(during, 'Bob');
        await getReady(again, file);
        during.startBattle();
        await startRound(during);
        await winRound(during, again);
        during.moveOn();
        expect(view(during)).toMatchObject({ phase: 'battleResults', winners: [view(bob).you] });
    });

    it('goes back to the results between two games', async () => {
        const { file, host, bob } = await startedBattle([[buzzerRound], [buzzerRound]]);
        await winRound(host, bob);
        host.moveOn();
        host.close();
        await settle();
        const resumed = await resumeLatest(file, host.battle);
        await getReady(await join(resumed, 'Bob'), file);
        resumed.startBattle();
        expect(view(resumed)).toMatchObject({ phase: 'gameResults', game: { index: 0, gamesLeft: 1 } });
        resumed.moveOn();
        await startRound(resumed);
        expect(view(resumed)).toMatchObject({ phase: 'round', game: { index: 1, roundIndex: 0 } });
    });

    it('waits up to a minute for the old code, then takes a new one', async () => {
        const { file, host } = await startedBattle([[buzzerRound]]);
        const code = host.store.getState().joinCode ?? '';
        host.close();
        await settle();
        network.takenCodes.add(code);
        const resumed = await resumeLatest(file, host.battle);
        await system.advance(30_000);
        expect(resumed.store.getState().joinCode).toBeNull();
        await system.advance(35_000);
        expect(resumed.store.getState().joinCodeChanged).toBe(true);
        expect(resumed.store.getState().joinCode).not.toBe(code);
    });

    it('offers a fitting backup when hosting', async () => {
        const { file, host } = await startedBattle([[buzzerRound]]);
        const open = async (blob: Blob) =>
            openForHosting(blob, 'test.battle', {
                archiveFormat: jsonArchiveFormat,
                battleFiles: new MemoryBattleFiles(),
                backups,
                catalog,
                logger: silentLogger,
            });
        expect((await open(file)).backup?.joinCode).toBe(host.store.getState().joinCode);
        expect((await open(await battleFile([[inputRound]]))).backup).toBeNull();
        const unfinished = await open(await battleFile([[]]));
        expect(unfinished.errors).toMatchObject([{ gameIndex: 0, message: { code: 'noRounds' } }]);
    });
});

describe('saving', () => {
    it('writes the file after each step and survives errors', async () => {
        const file = await battleFile([[buzzerRound]]);
        const written: Progress[] = [];
        let isBroken = false;
        const progressFile: WritableFile = {
            name: 'test.bpg',
            requestAccess: () => Promise.resolve(),
            write: async (content) => {
                if (isBroken) throw new Error('Disk full');
                written.push(JSON.parse(content as string) as Progress);
                return Promise.resolve();
            },
        };
        const host = await hostBattle(file, { progressFile });
        const alice = await join(host, 'Alice');
        await getReady(alice, file);
        await getReady(await join(host, 'Bob'), file);
        host.startBattle();
        await settle();
        expect(written).toHaveLength(1);
        expect(written[0]).toMatchObject({
            phase: 'inGame',
            joinCode: host.store.getState().joinCode,
            players: [{ id: 'secret-Alice', name: 'Alice' }, { name: 'Bob' }],
            currentGame: { index: 0, roundIndex: 0 },
        });

        await startRound(host);
        await winRound(host, alice);
        expect(written.at(-1)?.currentGame).toMatchObject({
            roundIndex: 1,
            roundPoints: { 'secret-Alice': 1 },
        });
        host.correctPoints('roundPoints', 'p2', 1);
        await settle();
        expect(written.at(-1)?.currentGame?.roundPoints).toMatchObject({ 'secret-Bob': 1 });

        isBroken = true;
        host.correctPoints('roundPoints', 'p2', 1);
        await settle();
        expect(host.store.getState().saveStatus).toEqual({ file: 'failed', backup: 'saved' });
        expect(backups.saved.at(-1)?.currentGame?.roundPoints).toMatchObject({ 'secret-Bob': 2 });
    });
});

describe('points and timers during a round', () => {
    const multi: Round = { question: [...question], answerType: { type: 'multibuzzer' } };
    const timed: Round = {
        ...inputRound,
        answerType: { type: 'input', timer: { start: 'first', seconds: 10, autoLogin: true } },
    };

    it('changes points right away, but resumes with those from before the round', async () => {
        const { file, host, alice, bob } = await startedBattle([[buzzerRound, multi]]);
        await winRound(host, alice);
        host.moveOn();
        await settle();
        await doPlayer(bob, { type: 'buzz', opening: 1 });
        await doHost(host, { type: 'judgeBuzz', correct: true });
        await doPlayer(bob, { type: 'buzz', opening: 2 });
        await doHost(host, { type: 'judgeBuzz', correct: true });
        expect(view(alice).players.map(({ roundPoints }) => roundPoints)).toEqual([1, 2]);
        expect(view(alice).roundFinished).toBe(false);

        host.correctPoints('roundPoints', view(host).players[0]?.id ?? '', 1);
        await settle();
        const loaded = await loadBattle(file, 'test.battle', jsonArchiveFormat, catalog);
        const saved = backups.saved.at(-1);
        expect(loaded.fingerprint).toBe(saved?.fingerprint);
        expect(Object.values(saved?.currentGame?.roundPoints ?? {})).toEqual([2, 0]);
        expect(saved?.currentGame?.roundIndex).toBe(1);

        await doHost(host, { type: 'endRound' });
        expect(Object.values(backups.saved.at(-1)?.currentGame?.roundPoints ?? {})).toEqual([2, 2]);
    });

    it('only counts what players have really lost', async () => {
        const points = { correct: 1, wrongEffect: 'lose', wrong: 2 } as const;
        const losing: Round = { ...multi, answerType: { type: 'multibuzzer', points } };
        const { host, alice } = await startedBattle([[losing]]);
        for (const [index, correct] of [false, true, false, true].entries()) {
            await doPlayer(alice, { type: 'buzz', opening: index + 1 });
            await doHost(host, { type: 'judgeBuzz', correct });
        }
        await doHost(host, { type: 'endRound' });
        expect(view(alice).players[0]?.roundPoints).toBe(1);
        expect(view(alice).round).toMatchObject({ points: { p1: 1 } });
    });

    it('closes answering by itself when the timer runs out', async () => {
        const { host, alice, bob } = await startedBattle([[timed]]);
        await doPlayer(bob, { type: 'draft', answer: { text: 'typed' } });
        await doPlayer(alice, { type: 'answer', answer: { text: 'done' } });
        // One second of grace after the end.
        await system.advance(10_900);
        expect(host.store.getState().round).toMatchObject({ step: 'answering' });
        await system.advance(200);
        expect(host.store.getState().round).toMatchObject({
            step: 'closed',
            answers: { p1: { text: 'done' }, p2: { text: 'typed' } },
        });
    });

    it('does not close anything after the host has stopped the timer', async () => {
        const { host, alice } = await startedBattle([[timed]]);
        await doPlayer(alice, { type: 'answer', answer: { text: 'done' } });
        await doHost(host, { type: 'stopTimer' });
        await system.advance(20_000);
        expect(host.store.getState().round).toMatchObject({ step: 'answering', timer: null });
    });

    it('tells everyone who has match point', async () => {
        const { alice, bob, host } = await startedBattle([[buzzerRound], [buzzerRound]]);
        expect(view(bob).matchPoint).toEqual(['p1', 'p2']);
        await winRound(host, alice);
        expect(view(bob).matchPoint).toEqual([]);
        host.moveOn();
        host.moveOn();
        await settle();
        // Bob could only tie.
        expect(view(bob)).toMatchObject({ phase: 'announcement', matchPoint: ['p1'] });
    });
});

describe('log', () => {
    const codes = (host: HostSession, from = 0) =>
        host.store
            .getState()
            .log.slice(from)
            .map(({ code, game, round, players = [], values = {} }) =>
                [[game ?? '-', round ?? '-'].join('.'), code, ...players, ...Object.values(values)].join(' '),
            );

    it('has a text for everything', () => {
        const texts = Object.keys(en.log.events).map((key) => key.replace(/_(one|other)$/, ''));
        expect(new Set(texts)).toEqual(new Set(BATTLE_EVENTS));
    });

    it('follows the battle from the lobby to the end', async () => {
        const { host, alice, bob } = await startedBattle([[buzzerRound, buzzerRound]], undefined, 1);
        const carol = network.connections.length;
        await join(host, 'Carol'); // Refused, so nothing happens.
        expect(network.connections.length).toBeGreaterThan(carol);
        await doHost(host, { type: 'endRound' });
        host.correctPoints('roundPoints', 'p1', 1);
        host.correctPoints('roundPoints', 'p1', 1);
        host.correctPoints('roundPoints', 'p2', -1); // There is nothing to lose.
        host.correctPoints('roundPoints', 'p2', 2);
        host.moveOn();
        network.connections[0]?.close();
        await system.advance(2000);
        expect(status(alice)).toEqual({ type: 'connected' });
        await winRound(host, bob);
        host.moveOn();
        expect(codes(host)).toEqual([
            '-.- joined Alice',
            '-.- joined Bob',
            '-.- battleStarted',
            '0.- gameStarted',
            '0.0 roundStarted',
            '0.0 endedEarly',
            '0.0 roundFinished',
            '0.0 correctedRoundPoints Alice 2 2',
            '0.0 correctedRoundPoints Bob 2 2',
            '0.1 tiebreakerStarted',
            '0.1 disconnected Alice',
            '0.1 reconnected Alice',
            '0.1 buzzed Bob',
            '0.1 judgedCorrect Bob',
            '0.1 pointsCorrect Bob 1 3',
            '0.1 roundFinished',
            '0.- gameFinished Bob 1',
            '0.- battleFinished Bob',
        ]);
        await settle();
        expect(backups.saved.at(-1)?.log).toEqual(host.store.getState().log);
    });

    it('mentions ties, and who leaves the lobby or is removed', async () => {
        const file = await battleFile([[buzzerRound]]);
        const host = await hostBattle(file);
        const alice = await join(host, 'Alice');
        const bob = await join(host, 'Bob');
        await join(host, 'Carol');
        alice.leave();
        await settle();
        host.removePlayer(view(host).players.find(({ name }) => name === 'Carol')?.id ?? '');
        await getReady(bob, file);
        await getReady(await join(host, 'Dave'), file);
        host.startBattle();
        await startRound(host);
        await doHost(host, { type: 'endRound' });
        host.moveOn();
        host.resolveTie(['p2']);
        expect(codes(host, 3).filter((code) => !code.includes('round'))).toEqual([
            '-.- left Alice',
            '-.- removed Carol',
            '-.- joined Dave',
            '-.- battleStarted',
            '0.- gameStarted',
            '0.0 endedEarly',
            '0.- tieDecided Dave',
            '0.- gameFinished Dave 1',
            // Nobody else has won a game.
            '0.- battleFinished Dave',
        ]);
    });

    it('continues after resuming, and says that the round starts again', async () => {
        const { file, host, bob } = await startedBattle([[buzzerRound, inputRound]]);
        await winRound(host, bob);
        host.moveOn();
        await settle();
        const saved = host.store.getState().log;
        host.close();
        await settle();

        const resume = async () => {
            const progress = readFittingProgress((await backups.find('battle-id')) ?? '', 'p', host.battle);
            const resumed = await hostBattle(file, { resume: progress });
            await getReady(await join(resumed, 'Bob'), file);
            resumed.startBattle();
            await settle();
            return resumed;
        };
        const first = await resume();
        expect(first.store.getState().log.slice(0, saved.length)).toEqual(saved);
        const again = ['-.- reconnected Bob', '-.- battleResumed', '0.1 roundAgain'];
        expect(codes(first, saved.length)).toEqual(again);
        await startRound(first);
        await doHost(first, { type: 'endRound' });
        first.close();
        await settle();

        // Now, the round is over, and nothing starts again. The game ends by itself.
        const second = await resume();
        expect(codes(second, saved.length + again.length)).toEqual([
            '0.1 roundStarted',
            '0.1 endedEarly',
            '0.1 roundFinished',
            '-.- reconnected Bob',
            '-.- battleResumed',
            '0.- gameFinished Bob 1',
            '0.- battleFinished Bob',
        ]);
    });

    it('is never sent to players', async () => {
        const { host, alice } = await startedBattle([[buzzerRound]]);
        await winRound(host, alice);
        const sent = network.connections.flatMap(({ received, other }) => [
            ...received,
            ...(other?.received ?? []),
        ]);
        expect(sent.length).toBeGreaterThan(0);
        expect(sent.join()).not.toMatch(/"log"|judgedCorrect|roundStarted/);
    });
});
