import type { ReactNode } from 'react';
import type { AssetSource } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { useAssetUrl } from '../state/useAssetUrl.ts';
import { Icon } from './Icon.tsx';
import styles from './Question.module.css';

/** The largest element of a round. Contains texts, pictures and clips. */
export function QuestionBlock({ children }: { children: ReactNode }) {
    return <section className={`${styles.question} bm-question`}>{children}</section>;
}

const LONG_TEXT = 160;

export function QuestionText({ children }: { children: string }) {
    return (
        <p className={`${styles.text} bm-question-text`} data-long={children.length > LONG_TEXT || undefined}>
            {children}
        </p>
    );
}

export function AssetError({ path }: { path: string }) {
    const t = useTexts();
    return (
        <p className={styles.failed} role="alert">
            <Icon name="warning" />
            {t('media.failed', { path })}
        </p>
    );
}

export function QuestionImage({ assets, path }: { assets: AssetSource; path: string }) {
    const t = useTexts();
    const asset = useAssetUrl(assets, path);
    return (
        <div className={`${styles.media} bm-question-image`}>
            {asset.status === 'loaded' && (
                <img className={styles.picture} src={asset.url} alt={t('media.image')} draggable={false} />
            )}
            {asset.status === 'failed' && <AssetError path={path} />}
        </div>
    );
}
