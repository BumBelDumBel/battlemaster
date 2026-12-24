import { Component, type ErrorInfo, type ReactNode } from 'react';
import type { Logger } from '@/application/ports/system.ts';
import { useTexts } from '../i18n/texts.ts';
import { Button } from '../widgets/Button.tsx';
import styles from './Results.module.css';

interface CrashBoundaryProps {
    logger: Logger;
    children: ReactNode;
}

/** Shows an understandable message instead of an empty page if there is an unexpected error. */
export class CrashBoundary extends Component<CrashBoundaryProps, { hasCrashed: boolean }> {
    override state = { hasCrashed: false };

    static getDerivedStateFromError() {
        return { hasCrashed: true };
    }

    override componentDidCatch(error: Error, info: ErrorInfo) {
        this.props.logger.error('The interface has crashed', error, info.componentStack);
    }

    override render() {
        return this.state.hasCrashed ? <CrashScreen /> : this.props.children;
    }
}

function CrashScreen() {
    const t = useTexts();
    return (
        <main className={styles.results}>
            <h1>{t('crash.title')}</h1>
            <p>{t('crash.text')}</p>
            <div className={styles.actions}>
                <Button look="primary" onClick={() => window.location.reload()}>
                    {t('crash.reload')}
                </Button>
            </div>
        </main>
    );
}
