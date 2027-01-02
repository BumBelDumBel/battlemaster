import type { ReactNode } from 'react';
import type { Item } from '@/domain/items.ts';
import type { Pictures } from '@/presentation/state/usePictures.ts';
import { Icon, type IconName } from '@/presentation/widgets/Icon.tsx';
import { MediaFrame } from '@/presentation/widgets/MediaFrame.tsx';
import { AssetError } from '@/presentation/widgets/Question.tsx';
import { usePassedSeconds } from '@/presentation/widgets/useLitTicks.ts';
import { useTexts } from '@/presentation/i18n/texts.ts';
import { COUNTDOWN_SECONDS } from '../logic/succession.ts';
import styles from './Stage.module.css';

/** Shown instead of a question or item. */
export function StageNote({ children }: { children: ReactNode }) {
    return (
        <div className={styles.area}>
            <p className={`${styles.note} bm-stage-note`}>{children}</p>
        </div>
    );
}

/** 3, 2, 1, so that nobody is surprised. */
export function StartCountdown({ until, hostNow }: { until: number; hostNow(): number }) {
    return <StartNumber key={until} until={until} hostNow={hostNow} />;
}

function StartNumber({ until, hostNow }: { until: number; hostNow(): number }) {
    const span = { since: until - COUNTDOWN_SECONDS * 1000, seconds: COUNTDOWN_SECONDS };
    const number = Math.max(1, COUNTDOWN_SECONDS - usePassedSeconds(span, hostNow));
    return (
        <div className={styles.area}>
            <span key={number} className={`${styles.number} bm-start-countdown`} data-number={number}>
                {number}
            </span>
        </div>
    );
}

interface VerdictProps {
    isRight: boolean;
    icon?: IconName;
    children: ReactNode;
}

/** What was revealed about the item. */
export function Verdict({ isRight, icon, children }: VerdictProps) {
    return (
        <p
            className={`${styles.verdict} bm-verdict`}
            data-verdict={isRight ? 'right' : 'wrong'}
            role="status"
        >
            <Icon name={icon ?? (isRight ? 'check' : 'close')} />
            {children}
        </p>
    );
}

interface LargeItemProps {
    item: Item;
    /** Changes with every item. */
    id: string;
    pictures: Pictures;
    /** Colors the border. */
    isRight?: boolean | undefined;
    /** Below the text. */
    children?: ReactNode;
}

const LONG_TEXT = 70;

/** A question or item that everyone has to read quickly, with its picture next to it. */
export function LargeItem({ item: { text = '', image }, id, pictures, isRight, children }: LargeItemProps) {
    const t = useTexts();
    const picture = image === undefined ? undefined : pictures[image];
    return (
        <div
            key={id}
            className={`${styles.item} bm-large-item`}
            data-verdict={isRight === undefined ? undefined : isRight ? 'right' : 'wrong'}
        >
            {image !== undefined && (
                <div className={styles.picture}>
                    {picture?.status === 'failed' && <AssetError path={image} />}
                    {picture?.status === 'loaded' && (
                        <MediaFrame
                            kind="image"
                            ratio={picture.ratio}
                            phase={id}
                            className="bm-question-image"
                        >
                            <img src={picture.url} alt={t('media.image')} draggable={false} />
                        </MediaFrame>
                    )}
                </div>
            )}
            {(text.trim() !== '' || children) && (
                <div className={styles.words}>
                    {text.trim() !== '' && (
                        <p
                            className={`${styles.text} bm-large-text`}
                            data-long={text.length > LONG_TEXT || undefined}
                        >
                            {text}
                        </p>
                    )}
                    {children}
                </div>
            )}
        </div>
    );
}
