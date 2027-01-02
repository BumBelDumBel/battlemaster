import type { CSSProperties, DragEvent } from 'react';
import { formatUnitValue } from '@/domain/numbers/unitValues.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { ItemCard } from '@/presentation/widgets/ItemCard.tsx';
import type { SortRound } from '../logic/schema.ts';
import { allItems, pileOf, sortedItems } from '../logic/sort.ts';
import { isDecided, type BoardControls, type Shown } from './Board.tsx';
import boardStyles from './Board.module.css';
import { itemName } from './itemName.ts';
import { Movable } from './Movable.tsx';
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

const SIDES = ['left', 'right'] as const;

const isLowerHalf = ({ currentTarget, clientY }: DragEvent<HTMLElement>) => {
    const { top, height } = currentTarget.getBoundingClientRect();
    return clientY > top + height / 2;
};

/** The list from top to bottom, and on both sides of it the items that are not in it yet. */
export function SortBoard({ round, shown, assets, controls }: SortBoardProps) {
    const t = useGameTexts();
    const board = useLatest<HTMLOListElement>(shown);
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
                {isHolding && <Icon name="plus" />}
            </button>
        ) : (
            <span className={`${styles.gap} bm-sort-gap`} aria-hidden="true" />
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

    // The list just fits without scrolling as soon as it is complete.
    const count = list.length + pile.length + (placed ? 1 : 0);
    const hasPictures = items.some(({ image }) => image !== undefined);

    return (
        <>
            {/* Every item stays on its side, no matter which others are placed. */}
            {SIDES.map((side) => {
                const onSide = pile.filter((item) => item % 2 === SIDES.indexOf(side));
                return (
                    <section
                        key={side}
                        className={`${styles.pile} bm-sort-pile`}
                        data-side={side}
                        aria-label={t('board.pile')}
                    >
                        {onSide.length > 0 && (
                            <>
                                <p className={styles.pileTitle}>
                                    {shown.hasTiebreaker ? t('board.tiebreakerPile') : t('board.pile')}
                                </p>
                                <ul className={`${styles.pileItems} ${boardStyles.scroller}`}>
                                    {onSide.map((item) => (
                                        <li key={item} className={`${styles.pileItem} bm-sort-item`}>
                                            <Movable
                                                label={t(onShow ? 'sort.show' : 'sort.choose', {
                                                    name: nameOf(item),
                                                })}
                                                itemProps={itemProps(item)}
                                                onClick={onShow && (() => onShow(item))}
                                            >
                                                {card(item)}
                                            </Movable>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                    </section>
                );
            })}
            <div
                className={`${styles.board} bm-board bm-sort-board`}
                style={{ '--count': count } as CSSProperties}
                data-pictures={hasPictures || undefined}
                data-decided={isDecided(shown) || undefined}
            >
                <ol
                    ref={board}
                    className={`${styles.list} ${boardStyles.scroller} bm-sort-list`}
                    aria-label={t('board.sorted')}
                >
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
                                    isLowerHalf(event) && !isPlaced ? place + 1 : place,
                                )}
                            >
                                {gap(place)}
                                <Movable
                                    label={t(showValue ? 'sort.showValue' : 'sort.choose', {
                                        name: nameOf(item),
                                    })}
                                    itemProps={isPlaced ? itemProps(item) : undefined}
                                    onClick={showValue}
                                >
                                    {card(item)}
                                </Movable>
                            </li>
                        );
                    })}
                    <li className={styles.last} {...dropProps(() => list.length)}>
                        {gap(list.length)}
                    </li>
                    {round.endLabel && <li className={`${styles.end} bm-sort-end`}>{round.endLabel}</li>}
                </ol>
            </div>
        </>
    );
}
