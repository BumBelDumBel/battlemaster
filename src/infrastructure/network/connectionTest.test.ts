import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NetworkError } from '@/application/ports/network.ts';
import { FakeNetwork } from '@/testing/fakes.ts';
import { testConnection } from './connectionTest.ts';

type Answers = Record<string, { type: string; port: number }>;

/** Every server in the list answers with a candidate. All others stay silent. */
function fakeServers(answers: Answers) {
    class FakeConnection extends EventTarget {
        iceGatheringState = 'new';
        close = vi.fn();
        createDataChannel = vi.fn();
        readonly #urls: string[];

        constructor({ iceServers = [] }: RTCConfiguration) {
            super();
            this.#urls = iceServers.flatMap(({ urls }) => urls);
        }

        async setLocalDescription() {
            await Promise.resolve();
            for (const url of this.#urls) {
                const answer = answers[url];
                if (!answer) continue;
                const candidate = { candidate: 'x', protocol: 'udp', address: '203.0.113.7', ...answer };
                this.dispatchEvent(Object.assign(new Event('icecandidate'), { candidate }));
            }
            this.iceGatheringState = 'complete';
            this.dispatchEvent(new Event('icegatheringstatechange'));
        }
    }
    vi.stubGlobal('RTCPeerConnection', FakeConnection);
}

const config = { iceServers: [{ urls: 'stun:a' }, { urls: ['turn:c', 'turn:d'], username: 'u' }] };
const extra = [{ urls: 'stun:b' }];
const seenAt = (port: number) => ({ type: 'srflx', port });

let network: FakeNetwork;
beforeEach(() => {
    network = new FakeNetwork();
});
afterEach(() => vi.unstubAllGlobals());

describe('testConnection', () => {
    it('is happy if everything answers', async () => {
        fakeServers({ 'stun:a': seenAt(1), 'stun:b': seenAt(1), 'turn:d': { type: 'relay', port: 9 } });
        expect(await testConnection(network, config, extra)).toEqual({
            browserAllows: true,
            serverReached: true,
            messageArrived: true,
            router: 'stable',
            relayAvailable: true,
        });
    });

    it('recognizes a router that uses changing addresses, and a missing relay', async () => {
        fakeServers({ 'stun:a': seenAt(1), 'stun:b': seenAt(2) });
        const report = await testConnection(network, config, extra);
        expect(report).toMatchObject({ router: 'changing', relayAvailable: false });
    });

    it('does not judge the router by a single answer', async () => {
        fakeServers({ 'stun:b': seenAt(1) });
        expect(await testConnection(network, config, extra)).toMatchObject({ router: 'unknown' });
    });

    it('notices that the signaling server is missing', async () => {
        fakeServers({});
        network.host = () => Promise.reject(new NetworkError('unavailable'));
        const report = await testConnection(network, config, extra);
        expect(report).toMatchObject({ serverReached: false, messageArrived: false, router: 'unreachable' });
    });

    it('notices that players cannot get through to the host', async () => {
        fakeServers({ 'stun:a': seenAt(1), 'stun:b': seenAt(1) });
        network.join = () => Promise.reject(new NetworkError('unavailable'));
        const report = await testConnection(network, config, extra);
        expect(report).toMatchObject({ serverReached: true, messageArrived: false });
    });

    it('does not even try if the browser blocks connections', async () => {
        network.canConnect = () => Promise.resolve(false);
        const host = vi.spyOn(network, 'host');
        expect(await testConnection(network, config, extra)).toMatchObject({ browserAllows: false });
        expect(host).not.toHaveBeenCalled();
    });
});
