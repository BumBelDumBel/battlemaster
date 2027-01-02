import { createStore, type StoreApi } from 'zustand/vanilla';
import {
    cancelTie,
    correctPoints,
    finishAnnouncement,
    finishRound,
    gamesLeft,
    givePoints,
    isTiebreakerGame,
    matchPoints,
    moveOn,
    nextStep,
    resolveTie,
    roundCount,
    roundNumber,
    skipTiebreakers,
    startBattle,
    tiebreakerIndex,
    type Battle,
    type BattleRules,
    type NextStep,
    type PointKind,
    type Tie,
} from '@/domain/battle/battle.ts';
import { createJoinCode } from '@/domain/battle/joinCode.ts';
import type { LogEntry } from '@/domain/battle/logEntry.ts';
import type { Progress } from '@/domain/files/progressFile.ts';
import { isSameUsername } from '@/domain/players/username.ts';
import { rulesOf, type LoadedBattle, type LoadedGame } from '../battle/loadBattle.ts';
import type { GameEvent, LoggedEvent, RoundContext } from '../gameModules/gameLogic.ts';
import type { WritableFile } from '../ports/files.ts';
import { NetworkError, type Connection, type HostEndpoint, type Network } from '../ports/network.ts';
import type { BackupStore } from '../ports/storage.ts';
import type { Logger, System } from '../ports/system.ts';
import type { BattleView } from '../protocol/battleView.ts';
import {
    isJoinFromOtherVersion,
    readPlayerMessage,
    writeMessage,
    type HostMessage,
    type PlayerMessage,
    type Refusal,
} from '../protocol/messages.ts';
import {
    beforeResuming,
    describeBattle,
    isNewRound,
    placeOf,
    type BattleEvent,
    type BattleEventCode,
} from './battleEvents.ts';
import { BattleLog } from './BattleLog.ts';
import { PingMeter } from './PingMeter.ts';
import { fromProgress, publicIdAt, toProgress } from './progressMapping.ts';
import { ProgressSaver, serializeProgress, type SaveStatus } from './ProgressSaver.ts';

export const ANNOUNCEMENT_MS = 5000;
const PING_INTERVAL_MS = 2000;
export const SILENCE_LIMIT_MS = 10_000;
const OPEN_RETRY_MS = 3000;
/** How long the signaling server may take to release the join code of an interrupted battle. */
const CODE_RELEASE_MS = 60_000;

/** The place of a player in the battle. It stays, even if the player is not connected. */
interface Seat {
    id: string;
    secretId: string;
    name: string;
    link: Link | null;
    fileLoaded: boolean;
    ready: boolean;
}

/** The connection to someone who might or might not have a seat. */
interface Link {
    connection: Connection;
    ping: PingMeter;
    lastHeard: number;
    seat: Seat | null;
    /** The last state that was sent, to recognize changes that do not concern this player. */
    lastView?: string;
}

/** Someone without a known id, who says to be a disconnected player. */
interface Claim {
    id: string;
    secretId: string;
    link: Link;
    seat: Seat;
}

/** How long a round has been going on. Times of the host in milliseconds. */
export interface RoundTime {
    since: number;
    /** Null as long as the round is not finished. */
    until: number | null;
}

export interface HostState {
    /** Null until the battle can be found by players for the first time. */
    joinCode: string | null;
    /** The code of the interrupted battle could not be used again. */
    joinCodeChanged: boolean;
    /** Whether new players can currently find the battle. */
    reachable: boolean;
    view: BattleView;
    /** State of the current round, as defined by the module of the game. */
    round: unknown;
    /** Null outside of a round. */
    roundTime: RoundTime | null;
    canStart: boolean;
    nextStep: NextStep | null;
    tie: Tie | null;
    claims: { id: string; name: string }[];
    /** Milliseconds by public player id. */
    pings: Record<string, number | null>;
    saveStatus: SaveStatus;
    /** Everything important that has happened. Players never get it. */
    log: readonly LogEntry[];
}

export interface HostDependencies {
    network: Network;
    backups: BackupStore;
    system: System;
    logger: Logger;
    /** How long the name of a game is shown, `ANNOUNCEMENT_MS` if left out. */
    announcementMs?: number;
}

export interface HostOptions {
    battle: LoadedBattle;
    hostName: string;
    progressFile: WritableFile | null;
    /** Has to fit to the battle, see `checkProgressFits`. */
    resume: Progress | null;
}

/**
 * Runs a battle on the computer of the host. The host is the authority: players only send what they
 * want to do, and get the new state after every change.
 */
export class HostSession {
    readonly store: StoreApi<HostState>;
    readonly battle: LoadedBattle;

    readonly #network: Network;
    readonly #system: System;
    readonly #logger: Logger;
    readonly #announcementMs: number;
    readonly #saver: ProgressSaver;
    /** Only final when the battle starts, as they depend on the number of players. */
    #fixedRules: BattleRules;
    readonly #hostName: string;
    readonly #resume: Progress | null;

    #endpoint: HostEndpoint | null = null;
    #links = new Set<Link>();
    #seats: Seat[] = [];
    #claims: Claim[] = [];
    #removedIds = new Set<string>();
    /** The number of the last attempt to join, by the id of the page. */
    #lastAttempts = new Map<string, number>();
    #nextSeatNumber = 1;

    #progress: Battle | null = null;
    #round: unknown = null;
    #roundTime: RoundTime | null = null;
    #moduleState: unknown = null;
    readonly #log: BattleLog;

    #cancelAnnouncement: (() => void) | null = null;
    #cancelRoundEvent: (() => void) | null = null;
    #stopTimers: (() => void)[] = [];
    #closed = false;

    constructor(
        { battle, hostName, progressFile, resume }: HostOptions,
        { network, backups, system, logger, announcementMs = ANNOUNCEMENT_MS }: HostDependencies,
    ) {
        this.battle = battle;
        this.#hostName = hostName;
        this.#resume = resume;
        this.#log = new BattleLog(resume?.log);
        this.#fixedRules = rulesOf(battle, resume?.players.length ?? battle.battle.playersMax);
        this.#network = network;
        this.#system = system;
        this.#logger = logger;
        this.#announcementMs = announcementMs;
        this.#saver = new ProgressSaver(progressFile, backups, logger, (saveStatus) =>
            this.store.setState({ saveStatus }),
        );
        this.#seats = (resume?.players ?? []).map(({ id, name }, index) => ({
            id: publicIdAt(index),
            secretId: id,
            name,
            link: null,
            fileLoaded: false,
            ready: false,
        }));
        this.store = createStore<HostState>(() => ({
            joinCode: null,
            joinCodeChanged: false,
            reachable: false,
            pings: {},
            saveStatus: { file: 'none', backup: 'none' },
            ...this.#describe(),
        }));
    }

    // ---- Opening and closing ----

    open(): void {
        this.#stopTimers.push(this.#system.every(PING_INTERVAL_MS, () => this.#pingAll()));
        void this.#openEndpoint();
    }

    async #openEndpoint(): Promise<void> {
        const oldCode = this.#resume?.joinCode;
        const oldCodeUntil = this.#system.now() + CODE_RELEASE_MS;

        while (!this.#closed) {
            const useOldCode = oldCode !== undefined && this.#system.now() < oldCodeUntil;
            const code = useOldCode ? oldCode : createJoinCode((limit) => this.#system.random(limit));
            try {
                const endpoint = await this.#network.host(code);
                if (this.#isClosed()) {
                    endpoint.close();
                    return;
                }
                this.#endpoint = endpoint;
                endpoint.onConnection((connection) => this.#accept(connection));
                endpoint.onReachable((reachable) => this.store.setState({ reachable }));
                this.store.setState({
                    joinCode: code,
                    joinCodeChanged: oldCode !== undefined && !useOldCode,
                    reachable: true,
                });
                if (this.#progress) this.#save();
                return;
            } catch (error) {
                this.#logger.warn('Opening the battle for players failed', error);
                const isTaken = error instanceof NetworkError && error.code === 'codeTaken';
                if (!isTaken || useOldCode) await this.#wait(OPEN_RETRY_MS);
            }
        }
    }

    /** Ends the session for everyone. */
    close(): void {
        if (this.#closed) return;
        this.#closed = true;
        this.#cancelAnnouncement?.();
        this.#cancelRoundEvent?.();
        for (const stop of this.#stopTimers) stop();
        for (const link of this.#links) {
            this.#send(link, { type: 'closed' });
            link.connection.close();
        }
        this.#links.clear();
        this.#endpoint?.close();
    }

    /** The compiler cannot know that this changes while waiting for something. */
    #isClosed(): boolean {
        return this.#closed;
    }

    #wait(milliseconds: number): Promise<void> {
        return new Promise((resolve) => {
            this.#system.after(milliseconds, resolve);
        });
    }

    // ---- Actions of the host ----

    startBattle(): void {
        if (!this.store.getState().canStart) return;
        if (this.#resume) {
            this.#moduleState = this.#resume.currentGame?.moduleState ?? null;
            this.#continueBattle(this.#resume);
            return;
        }
        this.#seats.forEach((seat, index) => (seat.id = publicIdAt(index)));
        this.#fixedRules = rulesOf(this.battle, this.#seats.length);
        this.#record([{ kind: 'battle', code: 'battleStarted' }]);
        this.#changeBattle(startBattle(this.#seats.map(({ id }) => id)));
    }

    #continueBattle(resume: Progress): void {
        const resumed = fromProgress(resume, this.#rulesIn(resume.currentGame?.index));
        this.#record([{ kind: 'battle', code: 'battleResumed' }]);
        const { phase, gameIndex, roundIndex } = resumed;
        if (phase === 'announcement' && this.#log.isInterrupted(gameIndex, roundIndex)) {
            const place = { game: gameIndex, round: roundIndex };
            this.#record([{ kind: 'round', code: 'roundAgain' }], place);
        }
        this.#changeBattle(resumed, beforeResuming(resumed, resume));
    }

    /** Next round, next game, or whatever comes next. */
    moveOn(): void {
        if (this.#progress) this.#changeBattle(moveOn(this.#progress, this.#rules));
    }

    resolveTie(winners: readonly string[]): void {
        if (this.#progress) this.#changeBattle(resolveTie(this.#progress, this.#rules, winners));
    }

    /** Decides a tie right away, although there are tiebreaker rounds or a tiebreaker game left. */
    skipTiebreakers(): void {
        if (this.#progress) this.#changeBattle(skipTiebreakers(this.#progress, this.#rules));
    }

    cancelTie(): void {
        if (this.#progress) this.#changeBattle(cancelTie(this.#progress));
    }

    correctPoints(kind: PointKind, playerId: string, change: number): void {
        const battle = this.#progress;
        if (!battle) return;
        const corrected = correctPoints(battle, kind, playerId, change, this.#allowsNegativePoints());
        if (corrected === battle) return;
        const total = corrected[kind][playerId] ?? 0;
        this.#record([
            {
                kind: 'points',
                code: kind === 'roundPoints' ? 'correctedRoundPoints' : 'correctedBattlePoints',
                playerIds: [playerId],
                // Less than wanted if it has stopped at 0.
                values: { change: total - (battle[kind][playerId] ?? 0), total },
            },
        ]);
        this.#changeBattle(corrected);
    }

    gameAction(action: unknown): void {
        this.#reduceRound(() => ({ from: 'host', action }));
    }

    removePlayer(playerId: string): void {
        const seat = this.#seats.find(({ id }) => id === playerId);
        if (!seat || this.#progress || this.#resume) return;
        this.#removedIds.add(seat.secretId);
        this.#recordPlayer('removed', seat);
        this.#seats = this.#seats.filter((other) => other !== seat);
        if (seat.link) this.#dismiss(seat.link, { type: 'removed' });
        this.#publish();
    }

    answerClaim(claimId: string, isSamePerson: boolean): void {
        const claim = this.#claims.find(({ id }) => id === claimId);
        if (!claim) return;
        this.#claims = this.#claims.filter((other) => other !== claim);
        if (isSamePerson && !claim.seat.link) {
            claim.seat.secretId = claim.secretId;
            this.#takeSeat(claim.link, claim.seat);
            this.#recordPlayer('reconnected', claim.seat);
            this.#refuseClaimsOf(claim.seat);
            this.#sendRoundEvent();
            this.#save();
        } else {
            this.#refuse(claim.link, 'usernameTaken');
        }
        this.#publish();
    }

    /** The content of the progress file, for browsers that cannot write it repeatedly. */
    currentProgress(): string | null {
        return this.#saver.latest && serializeProgress(this.#saver.latest);
    }

    // ---- Connections ----

    #accept(connection: Connection): void {
        const link: Link = {
            connection,
            ping: new PingMeter(),
            lastHeard: this.#system.now(),
            seat: null,
        };
        this.#links.add(link);
        connection.onClose(() => this.#drop(link));
        connection.onMessage((text) => this.#receive(link, text));
    }

    #send(link: Link, message: HostMessage): void {
        link.connection.send(writeMessage(message));
    }

    /** Sends a last message and closes the connection. */
    #dismiss(link: Link, message: HostMessage): void {
        this.#send(link, message);
        this.#links.delete(link);
        link.seat = null;
        link.connection.close();
    }

    #refuse(link: Link, reason: Refusal): void {
        this.#dismiss(link, { type: 'refused', reason });
    }

    /** The connection was lost, or the player has left. */
    #drop(link: Link): void {
        if (!this.#links.delete(link)) return;
        const { seat } = link;
        const hadClaim = this.#claims.some((claim) => claim.link === link);
        this.#claims = this.#claims.filter((claim) => claim.link !== link);
        if (seat) {
            seat.link = null;
            seat.fileLoaded = false;
            seat.ready = false;
            const isOpenLobby = !this.#progress && !this.#resume;
            this.#recordPlayer(isOpenLobby ? 'left' : 'disconnected', seat);
            if (isOpenLobby) this.#seats = this.#seats.filter((other) => other !== seat);
        }
        if (seat) this.#sendRoundEvent();
        if (seat || hadClaim) this.#publish();
    }

    #pingAll(): void {
        const now = this.#system.now();
        for (const link of [...this.#links]) {
            if (now - link.lastHeard > SILENCE_LIMIT_MS) {
                this.#logger.info('A player does not answer anymore');
                this.#drop(link);
                link.connection.close();
            } else {
                this.#send(link, { type: 'ping', id: link.ping.start(now), average: link.ping.average });
            }
        }
        this.store.setState({
            pings: Object.fromEntries(this.#seats.map(({ id, link }) => [id, link?.ping.average ?? null])),
        });
    }

    #receive(link: Link, text: string): void {
        if (!this.#links.has(link)) return;
        link.lastHeard = this.#system.now();
        if (isJoinFromOtherVersion(text)) {
            this.#refuse(link, 'differentVersion');
            return;
        }
        const message = readPlayerMessage(text);
        if (!message) {
            this.#logger.warn('Ignored an invalid message of a player');
            return;
        }
        if (message.type === 'pong') link.ping.finish(message.id, link.lastHeard);
        else if (message.type === 'join') this.#join(link, message);
        else if (message.type === 'leave') {
            this.#drop(link);
            link.connection.close();
        } else if (link.seat) this.#handle(link.seat, message);
    }

    #handle(seat: Seat, message: Exclude<PlayerMessage, { type: 'join' | 'pong' | 'leave' }>): void {
        switch (message.type) {
            case 'fileLoaded':
                seat.fileLoaded = message.fingerprint === this.battle.fingerprint;
                this.#publish();
                return;
            case 'ready':
                if (this.#progress || !seat.fileLoaded) return;
                seat.ready = message.ready;
                this.#publish();
                return;
            case 'gameAction':
                this.#handleGameAction(seat, message);
        }
    }

    #handleGameAction(seat: Seat, message: Extract<PlayerMessage, { type: 'gameAction' }>): void {
        const isCurrent =
            message.gameIndex === this.#progress?.gameIndex &&
            message.roundIndex === this.#progress.roundIndex;
        if (!isCurrent) return;
        this.#reduceRound((game) => {
            const action = game.logic.playerActionSchema.safeParse(message.action);
            if (action.success) return { from: 'player', playerId: seat.id, action: action.data };
            this.#logger.warn('Ignored an invalid game action of a player');
            return null;
        });
    }

    #join(link: Link, { playerId, name, pageId, attempt }: Extract<PlayerMessage, { type: 'join' }>): void {
        if (link.seat || this.#claims.some((claim) => claim.link === link)) return;
        if (attempt < (this.#lastAttempts.get(pageId) ?? 0)) {
            this.#logger.info('Ignored an attempt to join that the player has already given up');
            this.#drop(link);
            link.connection.close();
            return;
        }
        this.#lastAttempts.set(pageId, attempt);
        if (this.#removedIds.has(playerId)) {
            this.#refuse(link, 'removed');
            return;
        }

        const ownSeat = this.#seats.find(({ secretId }) => secretId === playerId);
        if (ownSeat) {
            if (ownSeat.link) this.#dismiss(ownSeat.link, { type: 'replaced' });
            else this.#recordPlayer('reconnected', ownSeat);
            ownSeat.fileLoaded = false;
            ownSeat.ready = false;
            this.#takeSeat(link, ownSeat);
            this.#refuseClaimsOf(ownSeat);
            this.#sendRoundEvent();
            this.#publish();
            return;
        }

        const sameName = this.#seats.find((seat) => isSameUsername(seat.name, name));
        const isOpenLobby = !this.#progress && !this.#resume;
        if (!isOpenLobby && sameName && !sameName.link) {
            const claim = { id: this.#system.uuid(), secretId: playerId, link, seat: sameName };
            this.#claims = [...this.#claims, claim];
            this.#send(link, { type: 'waitForHost' });
            this.#publish();
        } else if (sameName || isSameUsername(this.#hostName, name)) {
            this.#refuse(link, 'usernameTaken');
        } else if (!isOpenLobby) {
            this.#refuse(link, 'battleRunning');
        } else if (this.#seats.length >= this.battle.battle.playersMax) {
            this.#refuse(link, 'battleFull');
        } else {
            const seat: Seat = {
                id: `lobby${this.#nextSeatNumber++}`,
                secretId: playerId,
                name,
                link: null,
                fileLoaded: false,
                ready: false,
            };
            this.#seats = [...this.#seats, seat];
            this.#takeSeat(link, seat);
            this.#recordPlayer('joined', seat);
            this.#publish();
        }
    }

    #takeSeat(link: Link, seat: Seat): void {
        link.seat = seat;
        seat.link = link;
        this.#send(link, { type: 'accepted', fingerprint: this.battle.fingerprint });
    }

    #refuseClaimsOf(seat: Seat): void {
        const obsolete = this.#claims.filter((claim) => claim.seat === seat);
        this.#claims = this.#claims.filter((claim) => claim.seat !== seat);
        for (const { link } of obsolete) this.#refuse(link, 'usernameTaken');
    }

    // ---- Course of the battle ----

    #currentGame(): LoadedGame | undefined {
        return this.#progress ? this.battle.games[this.#progress.gameIndex] : undefined;
    }

    get #rules(): BattleRules {
        return this.#rulesIn(this.#progress?.gameIndex);
    }

    /** The rules while this game is played. What was played so far can decide which rounds are left. */
    #rulesIn(gameIndex: number | undefined): BattleRules {
        const loaded = gameIndex === undefined ? undefined : this.battle.games[gameIndex];
        const canPlay = loaded?.logic.canPlayRound?.bind(loaded.logic);
        if (!loaded || !canPlay) return this.#fixedRules;
        const unplayable = [...loaded.logic.getRounds(loaded.game).keys()].filter(
            (index) => !canPlay(loaded.game, index, this.#moduleState),
        );
        return {
            ...this.#fixedRules,
            games: this.#fixedRules.games.map((game, index) =>
                index === gameIndex ? { ...game, unplayable } : game,
            ),
        };
    }

    #allowsNegativePoints(): boolean {
        return this.#currentGame()?.game.negativePoints ?? false;
    }

    #roundContext(game: LoadedGame, roundIndex: number): RoundContext<LoadedGame['game']> {
        return {
            game: game.game,
            roundIndex,
            players: this.#seats.map(({ id, link }) => ({ id, connected: link !== null })),
            now: this.#system.now(),
            roundPoints: this.#progress?.roundPoints ?? {},
            moduleState: this.#moduleState,
        };
    }

    /** @param loggedUntil What the log already knows about. */
    #changeBattle(next: Battle, loggedUntil = this.#progress): void {
        const previous = this.#progress;
        if (next === previous) return;
        this.#progress = next;
        const isNewGame = next.phase === 'announcement' && previous?.phase !== 'announcement';
        if (isNewGame && next.roundIndex === 0) this.#moduleState = null;
        this.#record(describeBattle(loggedUntil, next, this.#rules));

        if (next.phase !== 'round') {
            this.#round = null;
            this.#roundTime = null;
        } else if (next.roundFinished && this.#roundTime?.until === null) {
            this.#roundTime = { ...this.#roundTime, until: this.#system.now() };
        }
        if (isNewGame) {
            this.#cancelAnnouncement = this.#system.after(this.#announcementMs, () => {
                if (this.#progress) this.#changeBattle(finishAnnouncement(this.#progress));
            });
        }
        const game = this.#currentGame();
        if (isNewRound(previous, next) && game) {
            this.#roundTime = { since: this.#system.now(), until: null };
            const context = this.#roundContext(game, next.roundIndex);
            this.#round = game.logic.startRound(context);
            this.#recordGame(game, null, this.#round, { from: 'system' }, context);
        }
        this.#planRoundEvent();

        this.#save();
        this.#publish();
    }

    /** @param eventFor Null if nothing should happen. */
    #reduceRound(eventFor: (game: LoadedGame) => GameEvent<unknown, unknown> | null): void {
        const game = this.#currentGame();
        const battle = this.#progress;
        if (!game || battle?.phase !== 'round' || this.#round === null) return;

        const event = eventFor(game);
        if (!event) return;

        const context = this.#roundContext(game, battle.roundIndex);
        const previous = this.#round;
        const next = game.logic.reduce(previous, event, context);
        if (next === previous) {
            this.#planRoundEvent();
            return;
        }
        this.#round = next;
        this.#recordGame(game, previous, next, event, context);

        const { logic } = game;
        const isOver = !battle.roundFinished && logic.isFinished(next);
        const changed = logic
            .pointChanges(next)
            .slice(logic.pointChanges(previous).length)
            .reduce((current, points) => givePoints(current, points, this.#allowsNegativePoints()), battle);
        if (isOver) this.#moduleState = logic.moduleStateAfter?.(next, context) ?? null;
        const nextBattle = isOver ? finishRound(changed) : changed;
        if (nextBattle === battle) {
            this.#planRoundEvent();
            this.#publish();
        } else {
            this.#changeBattle(nextBattle);
        }
    }

    #sendRoundEvent(): void {
        this.#reduceRound(() => ({ from: 'system' }));
    }

    /** Wakes up the round when something happens by itself. */
    #planRoundEvent(): void {
        this.#cancelRoundEvent?.();
        this.#cancelRoundEvent = null;
        const at =
            this.#round === null ? null : (this.#currentGame()?.logic.nextEventAt?.(this.#round) ?? null);
        if (at === null) return;
        // Timers of the browser can be slightly early. The round then ignores the event, and this plans another one.
        const delay = Math.max(1, at - this.#system.now());
        this.#cancelRoundEvent = this.#system.after(delay, () => this.#sendRoundEvent());
    }

    #save(): void {
        const { joinCode } = this.store.getState();
        if (!this.#progress || joinCode === null) return;
        const identity = {
            battleId: this.battle.battle.id,
            battleName: this.battle.battle.name,
            fingerprint: this.battle.fingerprint,
            joinCode,
        };
        this.#saver.save(
            toProgress(
                this.#progress,
                this.#moduleState,
                this.#seats,
                identity,
                this.#log.entries,
                this.#system.now(),
            ),
        );
    }

    // ---- Log ----

    #record(events: readonly BattleEvent[], place = placeOf(this.#progress)): void {
        for (const event of events) this.#add(event, place);
    }

    #recordPlayer(code: BattleEventCode, { id }: Seat): void {
        this.#record([{ kind: 'players', code, playerIds: [id] }]);
    }

    #recordGame(
        { logic }: LoadedGame,
        before: unknown,
        after: unknown,
        event: GameEvent<unknown, unknown>,
        context: RoundContext<LoadedGame['game']>,
    ): void {
        const place = placeOf(this.#progress);
        for (const logged of logic.describeEvents?.(before, after, event, context) ?? []) {
            this.#add(logged, { ...place, gameType: logic.type });
        }
    }

    #add({ kind, code, playerIds, values }: LoggedEvent, place: Partial<LogEntry>): void {
        const nameOf = (id: string) => this.#seats.find((seat) => seat.id === id)?.name ?? [];
        this.#log.add({
            time: this.#system.now(),
            ...place,
            kind,
            code,
            ...(playerIds && { players: playerIds.flatMap(nameOf) }),
            ...(values && { values }),
        });
    }

    // ---- State for host and players ----

    #canStart(): boolean {
        if (this.#progress) return false;
        const connected = this.#seats.filter(({ link }) => link !== null);
        if (!connected.every(({ ready }) => ready)) return false;
        if (this.#resume) return connected.length > 0;
        const { playersMin, playersMax } = this.battle.battle;
        return connected.length >= playersMin && connected.length <= playersMax;
    }

    #view(you: string | null, round: unknown): BattleView {
        const battle = this.#progress;
        const game = this.#currentGame();
        return {
            phase: battle?.phase ?? 'lobby',
            you,
            battleName: this.battle.battle.name,
            hostName: this.#hostName,
            players: this.#seats.map((seat, index) => ({
                id: seat.id,
                name: seat.name,
                connected: seat.link !== null,
                fileLoaded: seat.fileLoaded,
                ready: seat.ready,
                roundPoints: battle?.roundPoints[seat.id] ?? 0,
                battlePoints:
                    battle?.battlePoints[seat.id] ?? this.#resume?.players[index]?.battlePoints ?? 0,
            })),
            game:
                battle && game
                    ? {
                          index: battle.gameIndex,
                          isTiebreaker: isTiebreakerGame(battle, this.#rules),
                          name: game.game.name,
                          roundIndex: battle.roundIndex,
                          roundNumber: roundNumber(battle, this.#rules),
                          roundCount: roundCount(battle, this.#rules),
                          tiebreakerIndex: tiebreakerIndex(battle, this.#rules),
                          gamesLeft: gamesLeft(battle, this.#rules),
                          negativePoints: this.#allowsNegativePoints(),
                      }
                    : null,
            round,
            roundFinished: battle?.roundFinished ?? false,
            matchPoint: battle ? matchPoints(battle, this.#rules) : [],
            tied: [...(battle?.tie?.candidates ?? [])],
            finishedGames: (battle?.finishedGames ?? []).map(({ gameIndex, winners, battlePoints }) => ({
                name: this.battle.games[gameIndex]?.game.name ?? '',
                winners: [...winners],
                battlePoints,
            })),
            winners: [...(battle?.winners ?? [])],
            resumed: this.#resume !== null,
        };
    }

    #describe(): Pick<
        HostState,
        'view' | 'round' | 'roundTime' | 'canStart' | 'nextStep' | 'tie' | 'claims' | 'log'
    > {
        return {
            view: this.#view(null, null),
            round: this.#round,
            roundTime: this.#roundTime,
            canStart: this.#canStart(),
            nextStep: this.#progress && nextStep(this.#progress, this.#rules),
            tie: this.#progress?.tie ?? null,
            claims: this.#claims.map(({ id, seat }) => ({ id, name: seat.name })),
            log: this.#log.entries,
        };
    }

    #publish(): void {
        if (this.#closed) return;
        this.store.setState(this.#describe());
        const game = this.#currentGame();
        for (const seat of this.#seats) {
            if (!seat.link) continue;
            const round =
                game && this.#progress && this.#round !== null
                    ? game.logic.viewFor(
                          this.#round,
                          seat.id,
                          this.#roundContext(game, this.#progress.roundIndex),
                      )
                    : null;
            const view = this.#view(seat.id, round);
            // E.g. while someone else is typing, which only the host can see.
            const serialized = JSON.stringify(view);
            if (serialized === seat.link.lastView) continue;
            seat.link.lastView = serialized;
            this.#send(seat.link, { type: 'state', hostTime: this.#system.now(), view });
        }
    }
}
