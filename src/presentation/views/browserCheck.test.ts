import { describe, expect, it } from 'vitest';
import type { BrowserFeatures } from '@/application/compatibility/browserFeatures.ts';
import type { ConnectionReport } from '@/domain/compatibility/connectionReport.ts';
import { createI18n } from '../i18n/texts.ts';
import { describeConnection, describeFeatures, writeReport } from './browserCheck.ts';

const i18n = createI18n({});
const t = i18n.t.bind(i18n) as unknown as Parameters<typeof describeFeatures>[1];

const chrome: BrowserFeatures = {
    browser: 'Chrome 159',
    isSecure: true,
    canConnect: true,
    canWriteFiles: true,
    canStore: true,
    canShowMaps: true,
    unplayableFormats: [],
};
const fine: ConnectionReport = {
    browserAllows: true,
    serverReached: true,
    messageArrived: true,
    router: 'stable',
    relayAvailable: false,
};
const statuses = (results: { key: string; status: string }[]) =>
    Object.fromEntries(results.map(({ key, status }) => [key, status]));

describe('describeFeatures', () => {
    it('finds nothing to complain about in Chrome', () => {
        expect(new Set(Object.values(statuses(describeFeatures(chrome, t))))).toEqual(new Set(['ok']));
    });

    it('names the limitations of other browsers', () => {
        const firefox = { ...chrome, canWriteFiles: false, canShowMaps: false, unplayableFormats: ['mp4'] };
        const results = describeFeatures(firefox, t);
        expect(statuses(results)).toEqual({
            battles: 'ok',
            media: 'limited',
            maps: 'limited',
            progress: 'limited',
            creator: 'limited',
            storage: 'ok',
        });
        expect(results.find(({ key }) => key === 'media')?.text).toContain('mp4');
    });

    it('explains what to do if connections are blocked', () => {
        const [battles] = describeFeatures({ ...chrome, canConnect: false }, t);
        expect(battles).toMatchObject({ status: 'failed' });
        expect(battles?.text).toContain('chrome://flags');
    });
});

describe('describeConnection', () => {
    it('does not worry anyone because of a relay that is not needed', () => {
        const results = statuses(describeConnection(fine, t));
        expect(new Set(Object.values(results))).toEqual(new Set(['ok']));
        expect(results).not.toHaveProperty('relay');
        expect(statuses(describeConnection({ ...fine, router: 'changing' }, t))).toMatchObject({
            verdict: 'limited',
            relay: 'limited',
        });
    });

    it('only lists what could be tested', () => {
        const blocked = describeConnection({ ...fine, browserAllows: false }, t);
        expect(statuses(blocked)).toEqual({ verdict: 'failed', browser: 'failed' });
        const offline = describeConnection({ ...fine, serverReached: false, router: 'unreachable' }, t);
        expect(offline.map(({ key }) => key)).not.toContain('message');
    });
});

it('writes a report for the chat', () => {
    const report = writeReport('Chrome 159', describeConnection({ ...fine, router: 'changing' }, t), t);
    expect(report.split('\n').slice(0, 2)).toEqual([
        'Battlemaster check with Chrome 159',
        expect.stringMatching(/^\[!\] Might not work with everyone: /),
    ]);
});
