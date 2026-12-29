import { Peer, util, type DataConnection, type PeerError, type PeerJSOption } from 'peerjs';
import {
    NetworkError,
    type Connection,
    type HostEndpoint,
    type Network,
} from '@/application/ports/network.ts';
import type { Logger } from '@/application/ports/system.ts';
import type { ConnectionReport } from '@/domain/compatibility/connectionReport.ts';
import { testConnection } from './connectionTest.ts';
import { canConnectToOthers } from './connectivity.ts';

/** The only place that knows PeerJS. */

const CONNECT_TIMEOUT_MS = 15_000;
const RECONNECT_MS = 3000;
/** How long the other side has time to receive the last messages. */
const FAREWELL_MS = 1000;
/** Only asked by the connection test, and only next to the preset servers, which are all from one provider. */
const SECOND_STUN_SERVER: RTCIceServer = { urls: 'stun:stun.cloudflare.com:3478' };

function hostId(joinCode: string): string {
    return `battlemaster-${joinCode}`;
}

class PeerConnection implements Connection {
    readonly #connection: DataConnection;
    readonly #logger: Logger;
    #messageListener: ((text: string) => void) | null = null;
    #closeListener: (() => void) | null = null;
    /** Messages that arrive before anyone listens. */
    #waiting: string[] = [];
    #isClosed = false;

    constructor(connection: DataConnection, logger: Logger, onClosed?: () => void) {
        this.#connection = connection;
        this.#logger = logger;
        connection.on('data', (data) => {
            if (typeof data !== 'string') logger.warn('Ignored a message that is not a text');
            else if (this.#messageListener) this.#messageListener(data);
            else this.#waiting.push(data);
        });
        connection.on('error', (error) => logger.info('Connection error', error));
        connection.on('close', () => {
            this.#markClosed();
            onClosed?.();
        });
    }

    send(text: string): void {
        if (this.#isClosed || !this.#connection.open) return;
        try {
            void this.#connection.send(text);
        } catch (error) {
            this.#logger.warn('Sending a message failed', error);
        }
    }

    onMessage(listener: (text: string) => void): void {
        this.#messageListener = listener;
        for (const text of this.#waiting.splice(0)) listener(text);
    }

    onClose(listener: () => void): void {
        this.#closeListener = listener;
        if (this.#isClosed) listener();
    }

    close(): void {
        if (this.#isClosed) return;
        this.#connection.close({ flush: true });
        setTimeout(() => this.#connection.close(), FAREWELL_MS);
        this.#markClosed();
    }

    #markClosed(): void {
        if (this.#isClosed) return;
        this.#isClosed = true;
        this.#closeListener?.();
    }
}

class PeerHostEndpoint implements HostEndpoint {
    readonly #peer: Peer;
    #connectionListener: ((connection: Connection) => void) | null = null;
    #reachableListener: ((reachable: boolean) => void) | null = null;
    #reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    #isClosed = false;

    /** @param peer Has to be registered with the signaling server already. */
    constructor(peer: Peer, logger: Logger) {
        this.#peer = peer;
        peer.on('connection', (connection) => {
            // Chromium sometimes says twice that a connection is open, if the computer has few processor cores.
            connection.once('open', () => this.#connectionListener?.(new PeerConnection(connection, logger)));
        });
        peer.on('open', () => this.#reachableListener?.(true));
        peer.on('disconnected', () => {
            if (this.#isClosed) return;
            logger.warn('Lost the signaling server, trying to reconnect');
            this.#reachableListener?.(false);
            clearTimeout(this.#reconnectTimer);
            this.#reconnectTimer = setTimeout(() => {
                if (peer.disconnected && !peer.destroyed) peer.reconnect();
            }, RECONNECT_MS);
        });
        peer.on('error', (error) => logger.warn(`Signaling error: ${error.type}`, error));
    }

    onConnection(listener: (connection: Connection) => void): void {
        this.#connectionListener = listener;
    }

    onReachable(listener: (reachable: boolean) => void): void {
        this.#reachableListener = listener;
    }

    close(): void {
        this.#isClosed = true;
        clearTimeout(this.#reconnectTimer);
        // Releases the join code right away, while the farewell messages are still being sent.
        this.#peer.disconnect();
        setTimeout(() => this.#peer.destroy(), FAREWELL_MS);
    }
}

export class PeerNetwork implements Network {
    readonly #options: PeerJSOption;
    readonly #logger: Logger;

    constructor(options: PeerJSOption, logger: Logger) {
        this.#options = options;
        this.#logger = logger;
    }

    host(joinCode: string): Promise<HostEndpoint> {
        return this.#withPeer(hostId(joinCode), (peer, resolve) => {
            peer.once('open', () => resolve(new PeerHostEndpoint(peer, this.#logger)));
        });
    }

    join(joinCode: string): Promise<Connection> {
        return this.#withPeer(`battlemaster-player-${crypto.randomUUID()}`, (peer, resolve) => {
            peer.once('open', () => {
                const connection = peer.connect(hostId(joinCode), { reliable: true });
                connection.once('open', () =>
                    resolve(new PeerConnection(connection, this.#logger, () => peer.destroy())),
                );
            });
        });
    }

    canConnect(): Promise<boolean> {
        return canConnectToOthers(this.#options);
    }

    testConnection(): Promise<ConnectionReport> {
        const own = this.#options.config;
        return testConnection(this, own ?? util.defaultConfig, own ? [] : [SECOND_STUN_SERVER]);
    }

    /** Creates a peer that is destroyed again if the setup fails or takes too long. */
    #withPeer<T>(id: string, setUp: (peer: Peer, resolve: (value: T) => void) => void): Promise<T> {
        return new Promise((resolve, reject) => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- PeerJS copies the options.
            const peer = new Peer(id, this.#options);
            const fail = (error: NetworkError) => {
                finish();
                peer.destroy();
                reject(error);
            };
            const onError = (error: PeerError<string>) => {
                fail(new NetworkError(errorCodeOf(error.type), { cause: error }));
            };
            const timeout = setTimeout(() => fail(new NetworkError('unavailable')), CONNECT_TIMEOUT_MS);
            const finish = () => {
                clearTimeout(timeout);
                peer.off('error', onError);
                // PeerJS throws errors that nobody listens to.
                peer.on('error', (error) => this.#logger.info(`Peer error: ${error.type}`));
            };
            peer.on('error', onError);
            setUp(peer, (value) => {
                finish();
                resolve(value);
            });
        });
    }
}

function errorCodeOf(peerErrorType: string): NetworkError['code'] {
    switch (peerErrorType) {
        case 'unavailable-id':
            return 'codeTaken';
        case 'peer-unavailable':
            return 'battleNotFound';
        default:
            return 'unavailable';
    }
}
