import { util, type PeerJSOption } from 'peerjs';

/** Finding local addresses takes milliseconds, and asking a STUN server is usually done within a second. */
const TIMEOUT_MS = 5000;

/**
 * Finds out whether the browser offers any address that others could connect to. Some browsers never
 * do so for privacy reasons, e.g. ungoogled-chromium, and there every connection fails without an error.
 *
 * If in doubt, the answer is yes, because a wrong warning would be worse than none.
 */
export function canConnectToOthers(options: PeerJSOption): Promise<boolean> {
    if (typeof RTCPeerConnection === 'undefined') return Promise.resolve(false);
    return new Promise((resolve) => {
        const connection = new RTCPeerConnection(options.config ?? util.defaultConfig);
        const finish = (result: boolean) => {
            clearTimeout(timeout);
            connection.close();
            resolve(result);
        };
        const timeout = setTimeout(() => finish(true), TIMEOUT_MS);
        connection.addEventListener('icecandidate', ({ candidate }) => {
            // Null or an empty text mark the end of the search.
            if (candidate?.candidate) finish(true);
        });
        connection.addEventListener('icegatheringstatechange', () => {
            if (connection.iceGatheringState === 'complete') finish(false);
        });
        // Without a channel, there would be nothing to search addresses for.
        connection.createDataChannel('test');
        connection.setLocalDescription().catch(() => finish(true));
    });
}
