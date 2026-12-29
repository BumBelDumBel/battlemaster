import type { ConnectionReport } from '@/domain/compatibility/connectionReport.ts';
import type { Archive, ArchiveFormat } from '@/application/ports/archive.ts';
import {
    NetworkError,
    type Connection,
    type HostEndpoint,
    type Network,
} from '@/application/ports/network.ts';
import type { BackupStore, BattleFileStore } from '@/application/ports/storage.ts';
import type { Logger, System } from '@/application/ports/system.ts';
import type { Progress } from '@/domain/files/progressFile.ts';

/** Replacements for the outside world, so that whole battles can be tested without a browser. */

export const silentLogger: Logger = {
    trace: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
};

function checksum(text: string): number {
    return Array.from(text).reduce(
        (sum, character) => (sum * 31 + (character.codePointAt(0) ?? 0)) % 1_000_000_007,
        7,
    );
}

/** Lets everything run that is only waiting for promises. */
export async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
        // Unlike a timer, a message has no minimum delay.
        await new Promise<void>((resolve) => {
            const { port1, port2 } = new MessageChannel();
            port1.onmessage = () => {
                port1.close();
                resolve();
            };
            port2.postMessage(null);
        });
    }
}

export class FakeSystem implements System {
    #now = Date.UTC(2026, 11, 24);
    #counter = 0;
    #timers = new Set<{ at: number; run: () => void; every: number | null }>();

    now = () => this.#now;
    uuid = () => `uuid-${++this.#counter}`;
    random = (limit: number) => this.#counter++ % limit;

    #add(milliseconds: number, run: () => void, every: number | null): () => void {
        const timer = { at: this.#now + milliseconds, run, every };
        this.#timers.add(timer);
        return () => this.#timers.delete(timer);
    }

    after = (milliseconds: number, run: () => void) => this.#add(milliseconds, run, null);
    every = (milliseconds: number, run: () => void) => this.#add(milliseconds, run, milliseconds);

    async advance(milliseconds: number): Promise<void> {
        const end = this.#now + milliseconds;
        for (;;) {
            await settle();
            const [next] = [...this.#timers].filter(({ at }) => at <= end).sort((a, b) => a.at - b.at);
            if (!next) break;
            this.#now = next.at;
            if (next.every === null) this.#timers.delete(next);
            else next.at += next.every;
            next.run();
        }
        this.#now = end;
        await settle();
    }
}

class FakeConnection implements Connection {
    other: FakeConnection | null = null;
    #messageListener: ((text: string) => void) | null = null;
    #closeListener: (() => void) | null = null;
    #isClosed = false;
    /** Simulates a broken line: nothing arrives anymore, but nobody notices. */
    isSilent = false;
    readonly received: string[] = [];
    /** How something gets to the other side. */
    deliver: (run: () => void) => void = queueMicrotask;

    send(text: string): void {
        const { other } = this;
        if (this.#isClosed || this.isSilent || !other) return;
        this.deliver(() => {
            other.received.push(text);
            other.#messageListener?.(text);
        });
    }
    onMessage(listener: (text: string) => void): void {
        this.#messageListener = listener;
    }
    onClose(listener: () => void): void {
        this.#closeListener = listener;
    }
    close(): void {
        if (this.#isClosed) return;
        this.#isClosed = true;
        this.#closeListener?.();
        if (!this.isSilent) this.deliver(() => this.other?.close());
    }
}

/** Connects sessions directly with each other. */
export class FakeNetwork implements Network {
    readonly #hosts = new Map<string, (connection: Connection) => void>();
    /** The connections as seen by the players, in the order they were created. */
    readonly connections: FakeConnection[] = [];
    readonly takenCodes = new Set<string>();
    /** Simulates a slow host: new connections and everything sent through them only arrive with `deliverLate`. */
    isSlow = false;
    #late: (() => void)[] = [];

    async deliverLate(): Promise<void> {
        for (const deliver of this.#late.splice(0)) deliver();
        await settle();
    }

    async host(joinCode: string): Promise<HostEndpoint> {
        await Promise.resolve();
        if (this.#hosts.has(joinCode) || this.takenCodes.has(joinCode)) throw new NetworkError('codeTaken');
        this.#hosts.set(joinCode, () => undefined);
        return {
            onConnection: (listener) => this.#hosts.set(joinCode, listener),
            onReachable: () => undefined,
            close: () => this.#hosts.delete(joinCode),
        };
    }

    async join(joinCode: string): Promise<Connection> {
        await Promise.resolve();
        const accept = this.#hosts.get(joinCode);
        if (!accept) throw new NetworkError('battleNotFound');
        const player = new FakeConnection();
        const host = new FakeConnection();
        player.other = host;
        host.other = player;
        this.connections.push(player);
        if (this.isSlow) {
            player.deliver = (run) => this.#late.push(run);
            this.#late.push(() => accept(host));
        } else {
            accept(host);
        }
        return player;
    }

    canConnect(): Promise<boolean> {
        return Promise.resolve(true);
    }

    testConnection(): Promise<ConnectionReport> {
        return Promise.resolve({
            browserAllows: true,
            serverReached: true,
            messageArrived: true,
            router: 'stable',
            relayAvailable: false,
        });
    }
}

export class MemoryBattleFiles implements BattleFileStore {
    readonly files = new Map<string, Blob>();

    async keep(fingerprint: string, file: Blob): Promise<Blob> {
        this.files.set(fingerprint, file);
        return Promise.resolve(file);
    }
    async find(fingerprint: string): Promise<Blob | null> {
        return Promise.resolve(this.files.get(fingerprint) ?? null);
    }
}

export class MemoryBackups implements BackupStore {
    readonly saved: Progress[] = [];

    async save(progress: Progress): Promise<void> {
        this.saved.push(progress);
        return Promise.resolve();
    }
    async find(battleId: string): Promise<string | null> {
        const progress = this.saved.findLast((entry) => entry.battleId === battleId);
        return Promise.resolve(progress ? JSON.stringify(progress) : null);
    }
}

/** An archive whose "zip file" is a JSON object with all files. Faster and easier to read in tests. */
export const jsonArchiveFormat: ArchiveFormat = {
    async open(file): Promise<Archive> {
        const text = await file.text();
        const files = JSON.parse(text) as Record<string, string>;
        return {
            fingerprint: `fingerprint-${checksum(text)}`,
            has: (path) => path in files,
            readText: (path) => Promise.resolve(files[path] ?? ''),
            readBlob: (path, type) => Promise.resolve(new Blob([files[path] ?? ''], { type })),
        };
    },
    async pack(entries) {
        const files = await Promise.all(
            entries.map(async ({ path, content }) => [
                path,
                typeof content === 'string' ? content : await content.text(),
            ]),
        );
        return new Blob([JSON.stringify(Object.fromEntries(files))]);
    },
};
