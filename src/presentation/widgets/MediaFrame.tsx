import {
    useEffect,
    useEffectEvent,
    useState,
    type CSSProperties,
    type MouseEvent,
    type ReactNode,
} from 'react';
import { useTexts } from '../i18n/texts.ts';
import styles from './MediaFrame.module.css';

interface MediaFrameProps {
    /** `animation` is an image that can be played. */
    kind: 'image' | 'animation' | 'video';
    /** Width divided by height. Null as long as it is not known. */
    ratio: number | null;
    /** An enlarged picture gets small again as soon as this changes, e.g. to show the solution. */
    phase: string;
    /** Not for normal images. */
    isPlaying?: boolean;
    className?: string;
    /** Uses the whole space without an outline, as long as it is not enlarged. Parts of it can be cut off. */
    fills?: boolean;
    children: ReactNode;
    /** Lies on top and can be clicked. */
    overlay?: ReactNode;
    /** Shown below. */
    bar?: ReactNode;
    onContextMenu?: ((event: MouseEvent) => void) | undefined;
}

/**
 * Shows a picture or video as large as possible, with the outline directly around it. A click enlarges it
 * and leaves room for the buzzer, see `GameStage.module.css`. Everyone decides about that on their own.
 */
export function MediaFrame({
    kind,
    ratio,
    phase,
    isPlaying,
    className,
    fills = false,
    children,
    overlay,
    bar,
    onContextMenu,
}: MediaFrameProps) {
    const t = useTexts();
    const [enlargedIn, setEnlargedIn] = useState<string | null>(null);
    const isEnlarged = enlargedIn === phase;

    const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
        if (event.key === 'Escape' && !document.querySelector('dialog[open], :popover-open')) {
            setEnlargedIn(null);
        }
    });
    useEffect(() => {
        if (!isEnlarged) return;
        const listener = (event: KeyboardEvent) => onKeyDown(event);
        window.addEventListener('keydown', listener);
        return () => window.removeEventListener('keydown', listener);
    }, [isEnlarged]);

    return (
        <div
            className={styles.space}
            data-enlarged={isEnlarged ? true : undefined}
            data-fills={(fills && !isEnlarged) || undefined}
            // The area around it.
            onClick={(event) => {
                if (event.target === event.currentTarget) setEnlargedIn(null);
            }}
        >
            <div
                className={`${styles.frame} ${className ?? ''}`}
                style={ratio === null ? undefined : ({ '--ratio': ratio } as CSSProperties)}
                data-kind={kind}
                data-bar={bar ? true : undefined}
                onContextMenu={onContextMenu}
                data-playing={isPlaying ? true : undefined}
            >
                <div className={styles.screen}>
                    {children}
                    <button
                        type="button"
                        className={`${styles.zoom} bm-enlarge`}
                        aria-label={isEnlarged ? t('media.shrink') : t('media.enlarge')}
                        aria-pressed={isEnlarged}
                        onClick={() => setEnlargedIn(isEnlarged ? null : phase)}
                    />
                    {overlay}
                </div>
                {bar && <div className={styles.bar}>{bar}</div>}
            </div>
        </div>
    );
}
