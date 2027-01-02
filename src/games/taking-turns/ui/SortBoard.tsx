import type { DragEvent } from 'react';
import { formatUnitValue } from '@/domain/numbers/unitValues.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { ItemCard } from '@/presentation/widgets/ItemCard.tsx';
import type { SortRound } from '../logic/schema.ts';
import { allItems, pileOf, sortedItems } from '../logic/sort.ts';
import { isDecided, type BoardControls, type Shown } from './Board.tsx';
import boardStyles from './Board.module.css';
import { itemName } from './itemName.ts';
import styles from './SortBoard.module.css';
import { useGameTexts } from './texts.ts';
import { latestMove, useLatest } from './useLatest.ts';
import { usePlacing } from './usePlacing.ts';

interface SortBoardProps {
    round: SortRound;
    shown: Shown;
    assets: AssetSource;
    controls: BoardControls;
}

/** With more items than this, they are smaller. */
const FEW_ITEMS = 9;

const isRightHalf = ({ currentTarget, clientX }: DragEvent<HTMLElement>) => {
    const { left, width } = currentTarget.getBoundingClientRect();
    return clientX > left + width / 2;
};

/** The list, which is read like a text, and the items that are not in it yet. */
export function SortBoard({ round, shown, assets, controls }: SortBoardProps) {
    const t = useGameTexts();
    const board = useLatest<HTMLDivElement>(shown);
    const { isHolding, target, placeAt, itemProps, dropProps } = usePlacing(controls.onPlace);
    const { onShow, onShowValue } = controls;
    const { placed, values, revealed } = shown;
    const latest = latestMove(shown)?.item;

    const items = allItems(round);
    const list = sortedItems(round, shown);
    const pile = pileOf(round, shown).filter((item) => item !== placed?.item);
    const withPlaced = placed ? list.toSpliced(placed.place, 0, placed.item) : list;
    const nameOf = (item: number | undefined) => itemName(items[item ?? -1] ?? {});
    const isShown = (item: number) => item === round.reference || values.includes(item);

    const gapLabel = (place: number) => {
        const [before, after] = [list[place - 1], list[place]];
        if (before === undefined) return t('sort.placeBefore', { name: nameOf(after) });
        if (after === undefined) return t('sort.placeAfter', { name: nameOf(before) });
        return t('sort.placeBetween', { before: nameOf(before), after: nameOf(after) });
    };
    const gap = (place: number) =>
        controls.onPlace ? (
            <button
                type="button"
                className={`${styles.gap} bm-sort-gap`}
                aria-label={gapLabel(place)}
                disabled={!isHolding}
                data-target={target === place || undefined}
                onClick={() => placeAt(place)}
            >
                <Icon name={isHolding ? 'plus' : 'next'} />
            </button>
        ) : (
            <span className={`${styles.gap} bm-sort-gap`} aria-hidden="true">
                <Icon name="next" />
            </span>
        );
    const card = (item: number) => (
        <ItemCard {...items[item]} assets={assets} className={styles.card}>
            {isShown(item) && (
                <span className={`${styles.value} bm-sort-value`}>
                    {formatUnitValue(items[item]?.value ?? '', round)}
                </span>
            )}
        </ItemCard>
    );

    return (
        <div
            className={boardStyles.area}
            data-wide={
                items.length > FEW_ITEMS || items.some(({ image }) => image !== undefined) || undefined
            }
        >
            <div
                ref={board}
                className={`${styles.board} ${boardStyles.scroller} bm-board bm-sort-board`}
                data-dense={round.items.length > FEW_ITEMS || undefined}
                data-decided={isDecided(shown) || undefined}
            >
                <ol className={`${styles.list} bm-sort-list`} aria-label={t('board.sorted')}>
                    {round.startLabel && <li className={`${styles.end} bm-sort-end`}>{round.startLabel}</li>}
                    {withPlaced.map((item, index) => {
                        const isPlaced = item === placed?.item;
                        // The unconfirmed item does not count for the places of the others.
                        const place = placed && index > placed.place ? index - 1 : index;
                        const showValue =
                            onShowValue && !isShown(item) && !isPlaced ? () => onShowValue(item) : undefined;
                        return (
                            <li
                                key={item}
                                className={`${styles.item} bm-sort-item`}
                                data-placed={isPlaced || undefined}
                                data-reference={item === round.reference || undefined}
                                data-revealed={revealed.some((move) => move.item === item) || undefined}
                                data-latest={item === latest || undefined}
                                {...dropProps((event) =>
                                    isRightHalf(event) && !isPlaced ? place + 1 : place,
                                )}
                            >
                                {gap(place)}
                                {showValue ? (
                                    <button
                                        type="button"
                                        className={styles.movable}
                                        aria-label={t('sort.showValue', { name: nameOf(item) })}
                                        onClick={showValue}
                                    >
                                        {card(item)}
                                    </button>
                                ) : (
                                    <div
                                        className={styles.movable}
                                        aria-label={
                                            isPlaced ? t('sort.choose', { name: nameOf(item) }) : undefined
                                        }
                                        {...(isPlaced && itemProps(item))}
                                    >
                                        {card(item)}
                                    </div>
                                )}
                            </li>
                        );
                    })}
                    <li className={styles.item} {...dropProps(() => list.length)}>
                        {gap(list.length)}
                    </li>
                    {round.endLabel && <li className={`${styles.end} bm-sort-end`}>{round.endLabel}</li>}
                </ol>
                {pile.length > 0 && (
                    <section className={`${styles.pile} bm-sort-pile`} aria-label={t('board.pile')}>
                        <p className={styles.pileTitle}>
                            {shown.hasTiebreaker ? t('board.tiebreakerPile') : t('board.pile')}
                        </p>
                        <ul className={styles.list}>
                            {pile.map((item) => (
                                <li key={item} className={`${styles.item} bm-sort-item`}>
                                    {onShow ? (
                                        <button
                                            type="button"
                                            className={styles.movable}
                                            aria-label={t('sort.show', { name: nameOf(item) })}
                                            onClick={() => onShow(item)}
                                        >
                                            {card(item)}
                                        </button>
                                    ) : (
                                        <div
                                            className={styles.movable}
                                            aria-label={
                                                controls.onPlace && t('sort.choose', { name: nameOf(item) })
                                            }
                                            {...itemProps(item)}
                                        >
                                            {card(item)}
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </div>
    );
}
