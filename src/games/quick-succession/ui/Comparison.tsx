import type { ReactNode } from 'react';
import { formatUnitValue, type UnitValue } from '@/domain/numbers/unitValues.ts';
import type { ValueItem } from '@/domain/numbers/valueItems.ts';
import { useTexts } from '@/presentation/i18n/texts.ts';
import type { Pictures } from '@/presentation/state/usePictures.ts';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { MediaFrame } from '@/presentation/widgets/MediaFrame.tsx';
import { AssetError } from '@/presentation/widgets/Question.tsx';
import type { HigherLowerRound } from '../logic/schema.ts';
import styles from './Comparison.module.css';
import { useGameTexts } from './texts.ts';
import { useCountUp } from './useCountUp.ts';

interface ComparisonProps {
    round: HigherLowerRound;
    /** Of the right item. */
    position: number;
    isRevealed: boolean;
    pictures: Pictures;
}

/** An item with its value, and the next one, whose value is unknown at first. */
export function Comparison({ round, position, isRevealed, pictures }: ComparisonProps) {
    return (
        <div className={`${styles.items} bm-comparison`}>
            {[position - 1, position].map((index) => {
                const isLeft = index < position;
                const item = round.items[index] ?? {};
                return [
                    !isLeft && (
                        <span key="between" className={styles.between}>
                            <Icon name="upDown" />
                        </span>
                    ),
                    <ComparedItem
                        // Starts the animation again.
                        key={`${index} ${isLeft}`}
                        item={item}
                        id={String(index)}
                        isMoved={isLeft && index > 0}
                        pictures={pictures}
                    >
                        {!isLeft && !isRevealed ? (
                            <UnknownValue />
                        ) : (
                            <Value value={item.value ?? 0} round={round} counts={!isLeft} />
                        )}
                    </ComparedItem>,
                ];
            })}
        </div>
    );
}

interface ComparedItemProps {
    item: ValueItem;
    id: string;
    isMoved: boolean;
    pictures: Pictures;
    /** The value. */
    children: ReactNode;
}

const LONG_TEXT = 24;

function ComparedItem({ item: { text = '', image }, id, isMoved, pictures, children }: ComparedItemProps) {
    const t = useTexts();
    const picture = image === undefined ? undefined : pictures[image];
    return (
        <div className={`${styles.item} bm-comparison-item`} data-moved={isMoved || undefined}>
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
            {text.trim() !== '' && (
                <p className={styles.text} data-long={text.length > LONG_TEXT || undefined}>
                    {text}
                </p>
            )}
            {children}
        </div>
    );
}

function UnknownValue() {
    const t = useGameTexts();
    return (
        <p
            className={`${styles.value} bm-comparison-value`}
            data-unknown
            role="img"
            aria-label={t('higherLower.unknown')}
        >
            ?
        </p>
    );
}

const LONG_VALUE = 18;
/** Years would take too long from 0. */
const YEARS_COUNTED = 100;

function Value({ value, round, counts }: { value: UnitValue; round: HigherLowerRound; counts: boolean }) {
    const text = formatUnitValue(value, round);
    return (
        <p
            className={`${styles.value} bm-comparison-value`}
            data-long={text.length > LONG_VALUE || undefined}
            role="img"
            aria-label={text}
        >
            {counts && typeof value === 'number' ? <CountingValue value={value} round={round} /> : text}
        </p>
    );
}

function CountingValue({ value, round }: { value: number; round: HigherLowerRound }) {
    const shown = useCountUp(round.unitType === 'year' ? value - YEARS_COUNTED : 0, value);
    return formatUnitValue(shown, round);
}
