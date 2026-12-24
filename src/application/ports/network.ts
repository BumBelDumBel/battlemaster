import type { ConnectionReport } from '@/domain/compatibility/connectionReport.ts';

/** A connection between host and player. Only texts are transferred. */
export interface Connection {
    send(text: string): void;
    onMessage(listener: (text: string) => void): void;
    /** Called once, when the connection is lost or closed by any side. */
    onClose(listener: () => void): void;
    /** Messages that have already been sent still arrive. */
    close(): void;
}

export type NetworkErrorCode = 'codeTaken' | 'battleNotFound' | 'unavailable';

export class NetworkError extends Error {
    readonly code: NetworkErrorCode;

    constructor(code: NetworkErrorCode, options?: ErrorOptions) {
        super(code, options);
        this.name = 'NetworkError';
        this.code = code;
    }
}

/** The place where players find the host. */
export interface HostEndpoint {
    onConnection(listener: (connection: Connection) => void): void;
    /** Tells whether new players can currently find the host. Existing connections are not affected. */
    onReachable(listener: (reachable: boolean) => void): void;
    close(): void;
}

/** Everything in here fails with a NetworkError. */
export interface Network {
    host(joinCode: string): Promise<HostEndpoint>;
    join(joinCode: string): Promise<Connection>;
    /** Whether this browser is able to connect to others at all. Never fails. */
    canConnect(): Promise<boolean>;
    /** Tries out everything that is needed for a battle, with the real servers. Takes some seconds, never fails. */
    testConnection(): Promise<ConnectionReport>;
}
