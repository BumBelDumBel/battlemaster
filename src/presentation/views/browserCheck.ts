import type { BrowserFeatures } from '@/application/compatibility/browserFeatures.ts';
import {
    rateConnection,
    type ConnectionRating,
    type ConnectionReport,
} from '@/domain/compatibility/connectionReport.ts';
import type { AppTexts } from '../i18n/en.ts';
import type { TextKey, Translate } from '../i18n/texts.ts';

export type CheckStatus = 'ok' | 'limited' | 'failed';

export interface CheckResult {
    key: string;
    status: CheckStatus;
    title: string;
    text: string;
}

type T = Translate<AppTexts>;

function result(
    t: T,
    key: keyof AppTexts['check']['features'],
    status: CheckStatus,
    text: string,
): CheckResult {
    return { key, status, title: t(`check.features.${key}.title` as TextKey<AppTexts>), text };
}

/** What works in this browser, and what does not. */
export function describeFeatures(features: BrowserFeatures, t: T): CheckResult[] {
    const { isSecure, canConnect, canWriteFiles, canStore, canShowMaps, unplayableFormats } = features;
    const connection = () => {
        if (!isSecure) return result(t, 'battles', 'failed', t('check.features.battles.insecure'));
        if (!canConnect) {
            return result(
                t,
                'battles',
                'failed',
                `${t('connection.blocked')} ${t('connection.blockedReason')}`,
            );
        }
        return result(t, 'battles', 'ok', t('check.features.battles.ok'));
    };
    const media =
        unplayableFormats.length === 0
            ? result(t, 'media', 'ok', t('check.features.media.ok'))
            : result(
                  t,
                  'media',
                  'limited',
                  t('check.features.media.limited', { formats: unplayableFormats.join(', ') }),
              );
    const state = (isOk: boolean) => (isOk ? 'ok' : 'limited');
    return [
        connection(),
        media,
        result(t, 'maps', state(canShowMaps), t(`check.features.maps.${state(canShowMaps)}`)),
        result(t, 'progress', state(canWriteFiles), t(`check.features.progress.${state(canWriteFiles)}`)),
        result(t, 'creator', state(canWriteFiles), t(`check.features.creator.${state(canWriteFiles)}`)),
        result(t, 'storage', state(canStore), t(`check.features.storage.${state(canStore)}`)),
    ];
}

const RATING_STATUS: Record<ConnectionRating, CheckStatus> = {
    good: 'ok',
    risky: 'limited',
    localOnly: 'limited',
    impossible: 'failed',
};

/** The conclusion first, and then what it is based on. */
export function describeConnection(report: ConnectionReport, t: T): [CheckResult, ...CheckResult[]] {
    const { browserAllows, serverReached, messageArrived, router, relayAvailable } = report;
    const rating = rateConnection(report);
    const verdict: CheckResult = {
        key: 'verdict',
        status: RATING_STATUS[rating],
        title: t(`check.verdict.${rating}.title`),
        text: t(`check.verdict.${rating}.text`),
    };
    const step = (key: 'browser' | 'server' | 'message', isOk: boolean): CheckResult => ({
        key,
        status: isOk ? 'ok' : 'failed',
        title: t(`check.steps.${key}.title`),
        text: t(`check.steps.${key}.${isOk ? 'ok' : 'failed'}`),
    });
    const relay: CheckResult = {
        key: 'relay',
        status: relayAvailable ? 'ok' : 'limited',
        title: t('check.steps.relay.title'),
        text: t(relayAvailable ? 'check.steps.relay.ok' : 'check.steps.relay.missing'),
    };
    if (!browserAllows) return [verdict, step('browser', false)];
    return [
        verdict,
        step('server', serverReached),
        ...(serverReached ? [step('message', messageArrived)] : []),
        {
            key: 'router',
            status: router === 'unreachable' ? 'failed' : router === 'changing' ? 'limited' : 'ok',
            title: t('check.steps.router.title'),
            text: t(`check.steps.router.${router}`),
        },
        // Most people do not need one, so it is only worth mentioning if it helps or would help.
        ...(relayAvailable || rating !== 'good' ? [relay] : []),
    ];
}

const SYMBOLS: Record<CheckStatus, string> = { ok: '[ok]', limited: '[!]', failed: '[x]' };

/** Something that can be sent to the host in a chat. */
export function writeReport(browser: string, results: readonly CheckResult[], t: T): string {
    return [
        t('check.reportTitle', { browser }),
        ...results.map(({ status, title, text }) => `${SYMBOLS[status]} ${title}: ${text}`),
    ].join('\n');
}
