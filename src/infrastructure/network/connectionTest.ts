import type { Network } from '@/application/ports/network.ts';
import {
    routerBehavior,
    type ConnectionReport,
    type PublicAddress,
} from '@/domain/compatibility/connectionReport.ts';

const GATHERING_MS = 6000;
const REPLY_MS = 5000;

function gather(config: RTCConfiguration): Promise<RTCIceCandidate[]> {
    return new Promise((resolve) => {
        const connection = new RTCPeerConnection(config);
        const candidates: RTCIceCandidate[] = [];
        const finish = () => {
            clearTimeout(timeout);
            connection.close();
            resolve(candidates);
        };
        const timeout = setTimeout(finish, GATHERING_MS);
        connection.addEventListener('icecandidate', ({ candidate }) => {
            if (candidate?.candidate) candidates.push(candidate);
        });
        connection.addEventListener('icegatheringstatechange', () => {
            if (connection.iceGatheringState === 'complete') finish();
        });
        connection.createDataChannel('test');
        connection.setLocalDescription().catch(finish);
    });
}

function publicAddresses(candidates: RTCIceCandidate[]): PublicAddress[] {
    return candidates.flatMap(({ type, protocol, address, port }) =>
        type === 'srflx' && protocol === 'udp' && address !== null && port !== null
            ? [{ address, port }]
            : [],
    );
}

function serversOf(config: RTCConfiguration, kind: 'stun' | 'turn'): RTCIceServer[] {
    return (config.iceServers ?? []).filter(({ urls }) => [urls].flat().some((url) => url.startsWith(kind)));
}

/**
 * Asks every STUN server on its own whether it answers, and all together whether they see the same
 * address. Only the latter tells something about the router, as every search uses new ports.
 */
async function testRouter(stunServers: RTCIceServer[]) {
    const [together, ...alone] = await Promise.all([
        gather({ iceServers: stunServers }),
        ...stunServers.map((server) => gather({ iceServers: [server] })),
    ]);
    const answered = alone.filter((result) => publicAddresses(result).length > 0).length;
    return routerBehavior(publicAddresses(together), answered);
}

async function testRelay(turnServers: RTCIceServer[]): Promise<boolean> {
    if (turnServers.length === 0) return false;
    const candidates = await gather({ iceServers: turnServers, iceTransportPolicy: 'relay' });
    return candidates.length > 0;
}

/** Hosts something under a random code, joins it, and waits for the reply to a message. */
async function testMessage(network: Network) {
    const code = `check-${crypto.randomUUID()}`;
    const endpoint = await network.host(code).catch(() => null);
    if (!endpoint) return { serverReached: false, messageArrived: false };
    try {
        endpoint.onConnection((connection) => connection.onMessage((text) => connection.send(text)));
        const connection = await network.join(code);
        const messageArrived = await new Promise<boolean>((resolve) => {
            setTimeout(() => resolve(false), REPLY_MS);
            connection.onMessage(() => resolve(true));
            connection.send('test');
        });
        connection.close();
        return { serverReached: true, messageArrived };
    } catch {
        return { serverReached: true, messageArrived: false };
    } finally {
        endpoint.close();
    }
}

/** @param extraStunServers Only used here, to compare what they see with the answer of the usual servers. */
export async function testConnection(
    network: Network,
    config: RTCConfiguration,
    extraStunServers: RTCIceServer[],
): Promise<ConnectionReport> {
    if (!(await network.canConnect())) {
        return {
            browserAllows: false,
            serverReached: false,
            messageArrived: false,
            router: 'unreachable',
            relayAvailable: false,
        };
    }
    const [message, router, relayAvailable] = await Promise.all([
        testMessage(network),
        testRouter([...serversOf(config, 'stun'), ...extraStunServers]),
        testRelay(serversOf(config, 'turn')),
    ]);
    return { browserAllows: true, ...message, router, relayAvailable };
}
