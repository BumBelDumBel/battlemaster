import { Children, useState, type CSSProperties, type ReactNode } from 'react';
import type { AssetSource } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { useAssetUrl } from '../state/useAssetUrl.ts';
import { Icon } from './Icon.tsx';
import styles from './Question.module.css';

/** The text field at the top of a round. */
export function QuestionBlock({ children }: { children: ReactNode }) {
    return <section className={`${styles.question} bm-question`}>{children}</section>;
}

/** Pictures and clips of a question. They share the space between the question and the players. */
export function MediaArea({ children }: { children: ReactNode }) {
    const count = Children.count(children);
    const columns = count > 3 ? Math.ceil(count / 2) : count;
    return (
        <div
            className={`${styles.area} bm-question-media`}
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
            {children}
        </div>
    );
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
    /** Width divided by height. The outline can only fit the picture if this is known. */
    const [ratio, setRatio] = useState<number | null>(null);
    return (
        <div className={styles.media}>
            {asset.status === 'loaded' && (
                <img
                    className={`${styles.picture} bm-question-image`}
                    style={ratio === null ? undefined : ({ '--ratio': ratio } as CSSProperties)}
                    src={asset.url}
                    alt={t('media.image')}
                    draggable={false}
                    onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
                        if (naturalWidth && naturalHeight) setRatio(naturalWidth / naturalHeight);
                    }}
                />
            )}
            {asset.status === 'failed' && <AssetError path={path} />}
        </div>
    );
}
