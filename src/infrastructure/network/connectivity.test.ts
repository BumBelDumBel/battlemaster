import { afterEach, describe, expect, it, vi } from 'vitest';
import { canConnectToOthers } from './connectivity.ts';

/** Reports the given candidates, and then the end of the search. */
function fakeBrowser(candidates: (string | null)[], ends = true) {
    const close = vi.fn();
    class FakeConnection extends EventTarget {
        iceGatheringState = 'new';
        close = close;
        createDataChannel = vi.fn();
        async setLocalDescription() {
            await Promise.resolve();
            for (const text of candidates) {
                const candidate = text === null ? null : { candidate: text };
                this.dispatchEvent(Object.assign(new Event('icecandidate'), { candidate }));
            }
            if (!ends) return;
            this.iceGatheringState = 'complete';
            this.dispatchEvent(new Event('icegatheringstatechange'));
        }
    }
    vi.stubGlobal('RTCPeerConnection', FakeConnection);
    return close;
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('canConnectToOthers', () => {
    it('is possible as soon as there is an address', async () => {
        const close = fakeBrowser(['candidate:1 1 udp 1 test.local 1 typ host', null]);
        expect(await canConnectToOthers({})).toBe(true);
        expect(close).toHaveBeenCalled();
    });

    it('is not possible if the search ends without any address', async () => {
        // Chromium reports null at the end, Firefox an empty text before.
        fakeBrowser(['', null]);
        expect(await canConnectToOthers({})).toBe(false);
    });

    it('is not possible without WebRTC', async () => {
        vi.stubGlobal('RTCPeerConnection', undefined);
        expect(await canConnectToOthers({})).toBe(false);
    });

    it('does not raise a false alarm if the search takes too long', async () => {
        vi.useFakeTimers();
        fakeBrowser([], false);
        const result = canConnectToOthers({});
        await vi.advanceTimersByTimeAsync(10_000);
        expect(await result).toBe(true);
    });
});
