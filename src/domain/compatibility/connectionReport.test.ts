import { describe, expect, it } from 'vitest';
import { rateConnection, routerBehavior, type ConnectionReport } from './connectionReport.ts';

const fine: ConnectionReport = {
    browserAllows: true,
    serverReached: true,
    messageArrived: true,
    router: 'stable',
    relayAvailable: false,
};

describe('rateConnection', () => {
    it.each<[string, Partial<ConnectionReport>, ReturnType<typeof rateConnection>]>([
        ['everything works', {}, 'good'],
        ['the browser blocks connections', { browserAllows: false }, 'impossible'],
        ['the signaling server is missing', { serverReached: false, relayAvailable: true }, 'impossible'],
        ['the router uses changing addresses', { router: 'changing' }, 'risky'],
        ['a relay makes up for the router', { router: 'changing', relayAvailable: true }, 'good'],
        ['nothing gets in from the internet', { router: 'unreachable' }, 'localOnly'],
        ['only the own message is lost', { messageArrived: false }, 'risky'],
        ['nothing arrives at all', { router: 'unreachable', messageArrived: false }, 'impossible'],
    ])('%s', (_, changes, rating) => {
        expect(rateConnection({ ...fine, ...changes })).toBe(rating);
    });
});

describe('routerBehavior', () => {
    const v4 = { address: '203.0.113.7', port: 4000 };
    const v6 = { address: '2001:db8::7', port: 5000 };

    it('compares what the servers see', () => {
        expect(routerBehavior([v4], 2)).toBe('stable');
        expect(routerBehavior([v4, { ...v4, port: 4001 }], 2)).toBe('changing');
        expect(routerBehavior([v4, { ...v4, address: '203.0.113.8' }], 2)).toBe('changing');
    });

    it('does not mix up IPv4 and IPv6', () => {
        expect(routerBehavior([v4, v6], 2)).toBe('stable');
    });

    it('needs two answers for a comparison', () => {
        expect(routerBehavior([v4], 1)).toBe('unknown');
        expect(routerBehavior([], 0)).toBe('unreachable');
    });
});
