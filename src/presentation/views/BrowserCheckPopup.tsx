import { useEffect, useRef, useState } from 'react';
import type { BrowserFeatures } from '@/application/compatibility/browserFeatures.ts';
import type { ConnectionReport } from '@/domain/compatibility/connectionReport.ts';
import { useTexts } from '../i18n/texts.ts';
import { useServices } from '../state/services.ts';
import { Button } from '../widgets/Button.tsx';
import { Icon, type IconName } from '../widgets/Icon.tsx';
import { Popup } from '../widgets/Popup.tsx';
import {
    describeConnection,
    describeFeatures,
    writeReport,
    type CheckResult,
    type CheckStatus,
} from './browserCheck.ts';
import styles from './BrowserCheckPopup.module.css';

/** Shows what works in the current browser, and tests the connection on request. */
export function BrowserCheckPopup({ onClose }: { onClose(): void }) {
    const t = useTexts();
    const { inspectBrowser, testConnection } = useServices();
    const [features, setFeatures] = useState<BrowserFeatures | null>(null);
    const [connection, setConnection] = useState<ConnectionReport | 'running' | null>(null);
    const [isCopied, setIsCopied] = useState(false);
    const connectionSection = useRef<HTMLElement>(null);
    const isTested = connection !== null && connection !== 'running';

    useEffect(() => {
        let isObsolete = false;
        void inspectBrowser().then((found) => {
            if (!isObsolete) setFeatures(found);
        });
        return () => {
            isObsolete = true;
        };
    }, [inspectBrowser]);

    useEffect(() => {
        // The results might not fit into the popup together with everything above.
        if (isTested) connectionSection.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, [isTested]);

    const test = async () => {
        setConnection('running');
        setIsCopied(false);
        setConnection(await testConnection());
    };

    const featureResults = features && describeFeatures(features, t);
    const connectionResults = isTested ? describeConnection(connection, t) : null;

    const copy = () => {
        if (!features || !featureResults || !connectionResults) return;
        const report = writeReport(features.browser, [...connectionResults, ...featureResults], t);
        void navigator.clipboard.writeText(report).then(
            () => setIsCopied(true),
            // Everything can still be read and copied by hand.
            () => undefined,
        );
    };

    return (
        <Popup
            icon="settings"
            title={t('check.title')}
            onCancel={onClose}
            actions={
                <>
                    {connectionResults && (
                        <Button icon={isCopied ? 'check' : 'copy'} onClick={copy}>
                            {isCopied ? t('lobby.copied') : t('check.copy')}
                        </Button>
                    )}
                    <Button onClick={onClose}>{t('common.close')}</Button>
                </>
            }
        >
            <section className={styles.section}>
                <h3 className={styles.heading}>
                    {features ? t('check.browser', { browser: features.browser }) : t('common.loading')}
                </h3>
                {featureResults && <Results results={featureResults} />}
            </section>

            <section ref={connectionSection} className={styles.section}>
                <h3 className={styles.heading}>{t('check.connection')}</h3>
                <div className={styles.test} role="status">
                    {connectionResults ? (
                        <>
                            <Results results={connectionResults.slice(0, 1)} isVerdict />
                            <Results results={connectionResults.slice(1)} />
                            <p className={styles.hint}>{t('check.afterwards')}</p>
                        </>
                    ) : (
                        <p className={styles.hint}>
                            {t(connection === 'running' ? 'check.running' : 'check.explanation')}
                        </p>
                    )}
                </div>
                <div>
                    <Button
                        look={connectionResults ? 'normal' : 'primary'}
                        // Without https, the browser lacks functions that are needed for the test.
                        disabled={!features?.isSecure || connection === 'running'}
                        onClick={() => void test()}
                    >
                        {t(connectionResults ? 'check.testAgain' : 'check.test')}
                    </Button>
                </div>
            </section>
        </Popup>
    );
}

const ICONS: Record<CheckStatus, IconName> = { ok: 'check', limited: 'warning', failed: 'close' };

function Results({ results, isVerdict = false }: { results: readonly CheckResult[]; isVerdict?: boolean }) {
    const t = useTexts();
    return (
        <ul className={styles.results} data-verdict={isVerdict || undefined}>
            {results.map(({ key, status, title, text }) => (
                <li key={key} className={styles.result} data-status={status}>
                    <Icon name={ICONS[status]} className={styles.icon} />
                    <div>
                        <strong>{title}</strong>
                        {/* Otherwise, only the color and the icon would show it. */}
                        <span className={styles.status}> ({t(`check.status.${status}`)})</span>
                        <p className={styles.text}>{text}</p>
                    </div>
                </li>
            ))}
        </ul>
    );
}
