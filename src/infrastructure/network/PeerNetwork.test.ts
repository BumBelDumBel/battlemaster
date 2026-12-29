import { expect, it, vi } from 'vitest';
import type { Connection } from '@/application/ports/network.ts';
import { silentLogger } from '@/testing/fakes.ts';
import { PeerNetwork } from './PeerNetwork.ts';

const { FakePeer, Emitter } = vi.hoisted(() => {
    class Emitter {
        #listeners: { event: string; run: (value?: unknown) => void; once: boolean }[] = [];
        on(event: string, run: (value?: unknown) => void) {
            this.#listeners.push({ event, run, once: false });
        }
        once(event: string, run: (value?: unknown) => void) {
            this.#listeners.push({ event, run, once: true });
        }
        off(event: string, run: (value?: unknown) => void) {
            this.#listeners = this.#listeners.filter((entry) => entry.event !== event || entry.run !== run);
        }
        emit(event: string, value?: unknown) {
            const called = this.#listeners.filter((entry) => entry.event === event);
            this.#listeners = this.#listeners.filter((entry) => !called.includes(entry) || !entry.once);
            for (const { run } of called) run(value);
        }
    }
    class FakePeer extends Emitter {
        static last: FakePeer | null = null;
        constructor() {
            super();
            FakePeer.last = this;
        }
    }
    return { FakePeer, Emitter };
});
vi.mock('peerjs', () => ({ Peer: FakePeer, util: {} }));

it('reports a connection only once, even if the browser says twice that it is open', async () => {
    const hosting = new PeerNetwork({}, silentLogger).host('AAAAAA');
    const peer = FakePeer.last;
    peer?.emit('open');
    const endpoint = await hosting;
    const connections: Connection[] = [];
    endpoint.onConnection((connection) => connections.push(connection));

    const line = new Emitter();
    peer?.emit('connection', line);
    line.emit('open');
    line.emit('open');
    expect(connections).toHaveLength(1);
});
