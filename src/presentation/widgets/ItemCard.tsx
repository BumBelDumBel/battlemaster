import { useState, type CSSProperties, type ReactNode } from 'react';
import type { AssetSource } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { useAssetUrl } from '../state/useAssetUrl.ts';
import { classNames } from './classNames.ts';
import styles from './ItemCard.module.css';
import { AssetError, QuestionImage } from './Question.tsx';

interface ItemCardProps {
    text?: string | undefined;
    /** The path of a picture. */
    image?: string | undefined;
    assets: AssetSource;
    /** Shown before the text, e.g. a letter. */
    mark?: ReactNode;
    className?: string | undefined;
    /** See `MediaFrame`. Pictures can only be enlarged if it is given. */
    phase?: string;
    /** Nothing of a picture is cut off. The card is only as wide as the picture then. */
    isWhole?: boolean;
    /** Shown behind the text. */
    children?: ReactNode;
}

/** A text, a picture, or both. */
export function ItemCard({ text, image, assets, mark, className, phase, isWhole, children }: ItemCardProps) {
    const hasText = text !== undefined && text.trim() !== '';
    return (
        <div
            className={classNames(styles.card, 'bm-item', className)}
            data-whole={isWhole && image !== undefined ? true : undefined}
        >
            {image !== undefined && (
                <div className={styles.picture}>
                    {phase === undefined ? (
                        <ItemImage path={image} assets={assets} />
                    ) : (
                        <QuestionImage path={image} assets={assets} phase={phase} fills />
                    )}
                </div>
            )}
            {(mark !== undefined || hasText || children) && (
                <div className={styles.line}>
                    {mark !== undefined && <span className={`${styles.mark} bm-item-mark`}>{mark}</span>}
                    {hasText && <span className={styles.text}>{text}</span>}
                    {children}
                </div>
            )}
        </div>
    );
}

/** A picture that cannot be enlarged, e.g. because the item is dragged. */
export function ItemImage({ path, assets }: { path: string; assets: AssetSource }) {
    const t = useTexts();
    const asset = useAssetUrl(assets, path);
    const [ratio, setRatio] = useState(1.5);
    if (asset.status === 'failed') return <AssetError path={path} />;
    return asset.status === 'loaded' ? (
        <img
            className={styles.image}
            style={{ '--ratio': ratio } as CSSProperties}
            src={asset.url}
            alt={t('media.image')}
            draggable={false}
            onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
                if (naturalWidth > 0 && naturalHeight > 0) setRatio(naturalWidth / naturalHeight);
            }}
        />
    ) : null;
}
