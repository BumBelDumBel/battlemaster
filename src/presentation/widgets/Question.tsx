import { Children, useEffect, useState, type ReactNode } from 'react';
import type { AssetSource } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { useAssetUrl } from '../state/useAssetUrl.ts';
import { Button } from './Button.tsx';
import { ContextMenu, useMenuAnchor, type MenuEntry } from './ContextMenu.tsx';
import { Icon } from './Icon.tsx';
import { MediaFrame } from './MediaFrame.tsx';
import styles from './Question.module.css';

/** The text field at the top of a round. */
export function QuestionBlock({ children }: { children: ReactNode }) {
    return <section className={`${styles.question} bm-question`}>{children}</section>;
}

interface MediaAreaProps {
    of: 'question' | 'answer';
    children: ReactNode;
}

/** Pictures and clips. They share the space between the question and the players. */
export function MediaArea({ of, children }: MediaAreaProps) {
    const count = Children.count(children);
    const columns = count > 3 ? Math.ceil(count / 2) : count;
    return (
        <div
            className={`${styles.area} ${of === 'answer' ? 'bm-answer-media' : 'bm-question-media'}`}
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

interface QuestionImageProps {
    assets: AssetSource;
    path: string;
    /** See `MediaFrame`. */
    phase: string;
    /** Players must not see it. */
    isCovered?: boolean;
    /** Always shows a button for the host, as the image will probably be covered at some point. */
    hasCoverButton?: boolean;
    /** Only for the host, and only as long as it may be covered. */
    onCover?: ((covered: boolean) => void) | undefined;
    /** Only the host sees it anyway. */
    isHost?: boolean;
    /** See `MediaFrame`. */
    fills?: boolean;
}

/** Tells the host that players do not see this. */
export function HiddenNote() {
    const t = useTexts();
    return (
        <p className={`${styles.hidden} bm-hidden-note`}>
            <Icon name="hidden" />
            {t('media.hidden')}
        </p>
    );
}

/** For the menu of the host. Empty if nothing can be covered. */
export function useCoverEntry(
    isCovered: boolean,
    onCover: ((covered: boolean) => void) | undefined,
): MenuEntry[] {
    const t = useTexts();
    if (!onCover) return [];
    return [
        {
            icon: isCovered ? 'visible' : 'hidden',
            label: isCovered ? t('media.uncover') : t('media.cover'),
            onSelect: () => onCover(!isCovered),
        },
    ];
}

/** Known before the image is shown, as a covered one is not part of the page. */
function useImageRatio(url: string | undefined): number | null {
    const [ratio, setRatio] = useState<number | null>(null);
    useEffect(() => {
        if (url === undefined) return;
        const image = new Image();
        image.onload = () => {
            const { naturalWidth, naturalHeight } = image;
            if (naturalWidth && naturalHeight) setRatio(naturalWidth / naturalHeight);
        };
        image.src = url;
        return () => {
            image.onload = null;
        };
    }, [url]);
    return ratio;
}

export function QuestionImage({
    assets,
    path,
    phase,
    isCovered = false,
    hasCoverButton = false,
    onCover,
    isHost = false,
    fills = false,
}: QuestionImageProps) {
    const t = useTexts();
    const asset = useAssetUrl(assets, path);
    const ratio = useImageRatio(asset.status === 'loaded' ? asset.url : undefined);
    const { anchor, openAt, close } = useMenuAnchor();
    const entries = useCoverEntry(isCovered, onCover);
    if (asset.status === 'failed') return <AssetError path={path} />;
    return (
        <MediaFrame
            kind="image"
            ratio={ratio}
            phase={phase}
            className="bm-question-image"
            fills={fills}
            overlay={isHost && isCovered && <HiddenNote />}
            bar={
                onCover &&
                (hasCoverButton || isCovered) && (
                    <Button
                        icon={isCovered ? 'visible' : 'hidden'}
                        look={isCovered ? 'primary' : 'normal'}
                        onClick={() => onCover(!isCovered)}
                    >
                        {isCovered ? t('media.uncover') : t('media.cover')}
                    </Button>
                )
            }
            onContextMenu={entries.length > 0 ? openAt : undefined}
        >
            {anchor && entries.length > 0 && (
                <ContextMenu
                    key={anchor.id}
                    anchor={anchor}
                    onClose={close}
                    title={t('media.image')}
                    entries={entries}
                />
            )}
            {isCovered && !isHost && (
                <div className={`${styles.cover} bm-media-cover`} data-testid="image-cover" />
            )}
            {asset.status === 'loaded' && (isHost || !isCovered) && (
                <img src={asset.url} alt={t('media.image')} draggable={false} />
            )}
        </MediaFrame>
    );
}
