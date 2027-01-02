import type { CSSProperties } from 'react';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { ItemCard } from '@/presentation/widgets/ItemCard.tsx';
import { useDragOrder } from '@/presentation/widgets/useDragOrder.ts';
import { startOrderOf } from '../logic/order.ts';
import type { OrderType } from '../logic/schema.ts';
import { itemLetter } from './formatAnswer.ts';
import styles from './OrderBoard.module.css';
import { useGameTexts } from './texts.ts';

interface OrderBoardProps {
    answerType: OrderType;
    /** The items by their position in the correct order, which must not be given away. */
    order: readonly number[];
    assets: AssetSource;
    /** Missing if nothing can be moved. */
    onChange?: ((order: number[]) => void) | undefined;
}

/** All items with their letters, between the labels of both ends. */
export function OrderBoard({ answerType, order, assets, onChange }: OrderBoardProps) {
    const t = useGameTexts();
    const { items, startLabel, endLabel } = answerType;
    const dragging = useDragOrder((from, to) => {
        const moved = order[from];
        if (moved !== undefined) onChange?.(order.toSpliced(from, 1).toSpliced(to, 0, moved));
    }, order.length);
    // Pictures need more space, so they are next to each other.
    const hasPictures = items.some(({ image }) => image !== undefined);
    return (
        <section
            className={`${styles.board} bm-order`}
            aria-label={t('order.title')}
            data-pictures={hasPictures || undefined}
        >
            {startLabel?.trim() && <p className={`${styles.end} bm-order-end`}>{startLabel}</p>}
            <ol
                className={styles.list}
                // Up to four in a row.
                style={
                    {
                        '--columns': items.length > 4 ? Math.ceil(items.length / 2) : items.length,
                    } as CSSProperties
                }
                {...(onChange && dragging.listProps)}
            >
                {order.map((item, place) => {
                    const letter = itemLetter(answerType, item);
                    const { text, image } = items[item] ?? {};
                    const label = t('order.item', {
                        item: text?.trim() ? `${letter}: ${text}` : letter,
                        place: place + 1,
                    });
                    return (
                        <li
                            key={item}
                            className={`${styles.item} bm-order-item`}
                            {...(onChange && dragging.itemProps(place))}
                        >
                            <div
                                className={styles.handle}
                                {...(onChange && { ...dragging.handleProps(place), 'aria-label': label })}
                            >
                                <ItemCard text={text} image={image} assets={assets} mark={letter} />
                            </div>
                        </li>
                    );
                })}
            </ol>
            {endLabel?.trim() && <p className={`${styles.end} bm-order-end`}>{endLabel}</p>}
        </section>
    );
}

interface OrderLegendProps {
    answerType: OrderType;
    assets: AssetSource;
    phase: string;
}

/** What the host sees while the players are sorting. The own one of each player is above their avatar. */
export function OrderOverview(props: OrderLegendProps) {
    const t = useGameTexts();
    const { startLabel, endLabel } = props.answerType;
    const ends = [startLabel, endLabel].map((label) => label?.trim());
    return (
        <section className={`${styles.overview} bm-order`} aria-label={t('order.title')}>
            {ends.some(Boolean) && (
                <p className={`${styles.end} bm-order-end`}>
                    {ends.map((label) => label ?? '…').join(' → ')}
                </p>
            )}
            <OrderLegend {...props} />
        </section>
    );
}

/** What each letter stands for. */
export function OrderLegend({ answerType, assets, phase }: OrderLegendProps) {
    const t = useGameTexts();
    return (
        <ul className={`${styles.legend} bm-order-legend`} aria-label={t('order.legend')}>
            {startOrderOf(answerType).map((item) => (
                <li key={item}>
                    <ItemCard
                        text={answerType.items[item]?.text}
                        image={answerType.items[item]?.image}
                        assets={assets}
                        mark={itemLetter(answerType, item)}
                        phase={phase}
                    />
                </li>
            ))}
        </ul>
    );
}
