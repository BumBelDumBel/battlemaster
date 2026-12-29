import { createStore, type StoreApi } from 'zustand/vanilla';
import { FileFormatError } from '@/domain/files/fileFormat.ts';
import { loadBattle, type LoadedBattle } from '../battle/loadBattle.ts';
import type { GameCatalog } from '../gameModules/gameLogic.ts';
import type { ArchiveFormat } from '../ports/archive.ts';
import { NetworkError, type Connection, type Network } from '../ports/network.ts';
import type { BattleFileStore } from '../ports/storage.ts';
import type { Logger, System } from '../ports/system.ts';
import type { BattleView } from '../protocol/battleView.ts';
import {
    PROTOCOL_VERSION,
    readHostMessage,
    writeMessage,
    type HostMessage,
    type PlayerMessage,
    type Refusal,
} from '../protocol/messages.ts';
import type { JoinAttempts } from './JoinAttempts.ts';

const RETRY_MS = 2000;
const WATCH_INTERVAL_MS = 1000;
/** The host sends a ping every 2 seconds, so after this time the connection must be gone. */
const SILENCE_LIMIT_MS = 10_000;

export type JoinError = Refusal | 'battleNotFound' | 'unavailable';

export type PlayerStatus =
    | { type: 'connecting' }
    /** The host has to confirm that this is a returning player. */
    | { type: 'waitingForHost' }
    | { type: 'connected' }
    | { type: 'reconnecting' }
    /** All of the following are final. */
    | { type: 'refused'; reason: JoinError }
    | { type: 'removed' }
    | { type: 'replaced' }
    | { type: 'closed' };

export type BattleFileStatus =
    | { type: 'missing' }
    | { type: 'checking' }
    | { type: 'different' }
    | { type: 'broken'; error: FileFormatError }
    | { type: 'loaded'; battle: LoadedBattle };

export interface PlayerState {
    status: PlayerStatus;
    /** Null until the host has accepted the player for the first time. */
    view: BattleView | null;
    /** The state of the current round, or null if there is none or the file is missing. */
    round: unknown;
    file: BattleFileStatus;
    /** Milliseconds, measured by the host. */
    ping: number | null;
}

export interface PlayerDependencies {
    network: Network;
    battleFiles: BattleFileStore;
    archiveFormat: ArchiveFormat;
    catalog: GameCatalog;
    system: System;
    logger: Logger;
    /** Shared by all sessions of the page. */
    attempts: JoinAttempts;
}

export interface PlayerOptions {
    joinCode: string;
    username: string;
    playerId: string;
}

/** Takes part in a battle on the computer of a player. */
export class PlayerSession {
    readonly store: StoreApi<PlayerState>;
    readonly joinCode: string;

    readonly #options: PlayerOptions;
    readonly #dependencies: PlayerDependencies;
    #connection: Connection | null = null;
    #lastHeard = 0;
    /** Difference between the clocks of host and player, including the shortest delay seen so far. */
    #clockDifference = Infinity;
    #fingerprint: string | null = null;
    #finished = false;
    #stopWatching: (() => void) | null = null;

    constructor(options: PlayerOptions, dependencies: PlayerDependencies) {
        this.joinCode = options.joinCode;
        this.#options = options;
        this.#dependencies = dependencies;
        this.store = createStore<PlayerState>(() => ({
            status: { type: 'connecting' },
            view: null,
            round: null,
            file: { type: 'missing' },
            ping: null,
        }));
    }

    // ---- Actions of the player ----

    connect(): void {
        this.#stopWatching = this.#dependencies.system.every(WATCH_INTERVAL_MS, () => this.#watch());
        void this.#connect();
    }

    leave(): void {
        this.#send({ type: 'leave' });
        this.#finish(this.store.getState().status);
    }

    setReady(ready: boolean): void {
        this.#send({ type: 'ready', ready });
    }

    gameAction(action: unknown): void {
        const game = this.store.getState().view?.game;
        if (!game) return;
        this.#send({ type: 'gameAction', gameIndex: game.index, roundIndex: game.roundIndex, action });
    }

    async chooseFile(file: Blob, fileName: string): Promise<void> {
        const fingerprint = this.#fingerprint;
        if (fingerprint === null) return;
        const { archiveFormat, battleFiles, catalog, logger } = this.#dependencies;
        this.store.setState({ file: { type: 'checking' } });
        try {
            const archive = await archiveFormat.open(file, fileName);
            if (archive.fingerprint !== fingerprint) {
                this.store.setState({ file: { type: 'different' } });
                return;
            }
            const kept = await battleFiles.keep(fingerprint, file).catch((error: unknown) => {
                logger.warn('The battle file could not be kept in the browser', error);
                return file;
            });
            this.#useBattle(await loadBattle(kept, fileName, archiveFormat, catalog));
        } catch (error) {
            logger.warn('The battle file could not be loaded', error);
            const reason =
                error instanceof FileFormatError ? error : new FileFormatError('notABattle', fileName);
            this.store.setState({ file: { type: 'broken', error: reason } });
        }
    }

    /** The current time on the clock of the host. */
    hostNow(): number {
        const now = this.#dependencies.system.now();
        return Number.isFinite(this.#clockDifference) ? now - this.#clockDifference : now;
    }

    // ---- Connection ----

    #send(message: PlayerMessage): void {
        this.#connection?.send(writeMessage(message));
    }

    async #connect(): Promise<void> {
        const { network, system, logger, attempts } = this.#dependencies;
        const { joinCode, username, playerId } = this.#options;
        try {
            const connection = await network.join(joinCode);
            if (this.#finished) {
                connection.close();
                return;
            }
            this.#connection = connection;
            this.#lastHeard = system.now();
            this.#clockDifference = Infinity;
            connection.onMessage((text) => {
                if (this.#connection === connection) this.#receive(text);
            });
            connection.onClose(() => {
                if (this.#connection === connection) this.#lost();
            });
            this.#send({
                type: 'join',
                protocolVersion: PROTOCOL_VERSION,
                playerId,
                name: username,
                ...attempts.next(),
            });
        } catch (error) {
            logger.info('Connecting to the host failed', error);
            const reason =
                error instanceof NetworkError && error.code === 'battleNotFound'
                    ? 'battleNotFound'
                    : 'unavailable';
            if (this.store.getState().view === null) this.#finish({ type: 'refused', reason });
            else this.#retryLater();
        }
    }

    #retryLater(): void {
        this.#dependencies.system.after(RETRY_MS, () => {
            if (!this.#finished) void this.#connect();
        });
    }

    #lost(): void {
        this.#connection = null;
        if (this.#finished) return;
        if (this.store.getState().view === null) {
            this.#finish({ type: 'refused', reason: 'unavailable' });
            return;
        }
        this.store.setState({ status: { type: 'reconnecting' }, ping: null });
        this.#retryLater();
    }

    #watch(): void {
        const connection = this.#connection;
        if (!connection || this.#dependencies.system.now() - this.#lastHeard <= SILENCE_LIMIT_MS) return;
        this.#lost();
        connection.close();
    }

    #finish(status: PlayerStatus): void {
        this.#finished = true;
        this.#stopWatching?.();
        this.#connection?.close();
        this.#connection = null;
        this.store.setState({ status });
    }

    #receive(text: string): void {
        const message = readHostMessage(text);
        this.#lastHeard = this.#dependencies.system.now();
        if (message) this.#handle(message);
        else this.#dependencies.logger.warn('Ignored an invalid message of the host');
    }

    #handle(message: HostMessage): void {
        switch (message.type) {
            case 'waitForHost':
                this.store.setState({ status: { type: 'waitingForHost' } });
                return;
            case 'accepted':
                this.store.setState({ status: { type: 'connected' } });
                void this.#prepareFile(message.fingerprint);
                return;
            case 'refused':
                this.#finish({ type: 'refused', reason: message.reason });
                return;
            case 'state':
                this.#clockDifference = Math.min(this.#clockDifference, this.#lastHeard - message.hostTime);
                this.#show(message.view);
                return;
            case 'ping':
                this.#send({ type: 'pong', id: message.id });
                this.store.setState({ ping: message.average });
                return;
            case 'removed':
            case 'replaced':
            case 'closed':
                this.#finish({ type: message.type });
        }
    }

    // ---- State ----

    #show(view: BattleView): void {
        const { file } = this.store.getState();
        this.store.setState({
            view,
            round: file.type === 'loaded' ? this.#readRound(view, file.battle) : null,
        });
    }

    #readRound(view: BattleView, battle: LoadedBattle): unknown {
        const logic = view.game && battle.games[view.game.index]?.logic;
        if (!logic || view.round === null || view.round === undefined) return null;
        const round = logic.playerViewSchema.safeParse(view.round);
        if (round.success) return round.data;
        this.#dependencies.logger.warn('Ignored an invalid state of a round', round.error);
        return null;
    }

    async #prepareFile(fingerprint: string): Promise<void> {
        this.#fingerprint = fingerprint;
        const { file } = this.store.getState();
        if (file.type === 'loaded' && file.battle.fingerprint === fingerprint) {
            this.#send({ type: 'fileLoaded', fingerprint });
            return;
        }

        const { battleFiles, archiveFormat, catalog, logger } = this.#dependencies;
        this.store.setState({ file: { type: 'checking' } });
        try {
            const kept = await battleFiles.find(fingerprint);
            if (kept) {
                this.#useBattle(await loadBattle(kept, 'battle', archiveFormat, catalog));
                return;
            }
        } catch (error) {
            logger.warn('The kept battle file could not be used', error);
        }
        this.store.setState({ file: { type: 'missing' } });
    }

    #useBattle(battle: LoadedBattle): void {
        const { view } = this.store.getState();
        this.store.setState({
            file: { type: 'loaded', battle },
            round: view && this.#readRound(view, battle),
        });
        this.#send({ type: 'fileLoaded', fingerprint: battle.fingerprint });
    }
}
