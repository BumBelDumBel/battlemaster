import type { Item } from '@/domain/items.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { ItemCard } from '@/presentation/widgets/ItemCard.tsx';
import { isOnBoard, movesOn } from '../logic/board.ts';
import { categoriesOf, matchRules, mixedOrder, valuesOf } from '../logic/match.ts';
import type { MatchRound } from '../logic/schema.ts';
import { isDecided, type BoardControls, type Shown } from './Board.tsx';
import boardStyles from '@/presentation/widgets/Board.module.css';
import { itemName } from '@/domain/items.ts';
import styles from './MatchBoard.module.css';
import { Movable } from './Movable.tsx';
import { useGameTexts } from './texts.ts';
import { latestMove, useLatest } from './useLatest.ts';
import { usePlacing } from './usePlacing.ts';

interface MatchBoardProps {
    round: MatchRound;
    shown: Shown;
    assets: AssetSource;
    controls: BoardControls;
}

/** With more categories than this, everything is smaller. */
const FEW_CATEGORIES = 8;

/** The categories with their places, and the values that are still free. */
export function MatchBoard({ round, shown, assets, controls }: MatchBoardProps) {
    const t = useGameTexts();
    const board = useLatest<HTMLDivElement>(shown);
    const { isHolding, target, placeAt, itemProps, dropProps } = usePlacing(controls.onPlace);
    const { onPlace, onShow } = controls;
    const { placed, revealed } = shown;
    const latest = latestMove(shown)?.place;

    const [categories, values] = [categoriesOf(round), valuesOf(round)];
    const order = mixedOrder(round);
    const moves = movesOn(shown);
    const missing = matchRules.missing(round, shown);
    // Before, it would say too much about what is left.
    const areBaitsMarked = isDecided(shown) && missing.length === 0;
    const freeValues = order.values.filter((item) => !isOnBoard(shown, item) && item !== placed?.item);
    const hasBaits = round.categoryBaits.length + round.valueBaits.length > 0;

    const card = (item: Item | undefined, className?: string) => (
        <ItemCard {...item} assets={assets} className={className} />
    );
    const valueCard = (item: number) => card(values[item], styles.value);
    const bait = <span className={`${styles.baitTag} bm-match-bait`}>{t('match.bait')}</span>;
    const heading = (label: string, baits: number) => (
        <h3 className={`${styles.heading} bm-match-heading`}>
            {label}
            {hasBaits && <span className={styles.baits}>{t('match.baits', { count: baits })}</span>}
        </h3>
    );
    const categoryLabel = round.categoryLabel ?? t('match.categories');
    const valueLabel = round.valueLabel ?? t('match.values');

    return (
        <div className={boardStyles.area} data-wide>
            <div
                className={`${styles.board} bm-board bm-match-board`}
                data-dense={categories.length > FEW_CATEGORIES || undefined}
            >
                <section className={styles.side} aria-label={categoryLabel}>
                    {heading(categoryLabel, round.categoryBaits.length)}
                    <div ref={board} className={boardStyles.scroller}>
                        <ul className={`${styles.grid} bm-match-grid`}>
                            {order.categories.map((place) => {
                                const confirmed = moves.find((move) => move.place === place);
                                const isPlaced = placed?.place === place;
                                const name = itemName(categories[place] ?? {});
                                return (
                                    <li
                                        key={place}
                                        className={`${styles.category} bm-match-category`}
                                        data-solved={confirmed !== undefined || undefined}
                                        data-revealed={
                                            revealed.some((move) => move.place === place) || undefined
                                        }
                                        data-placed={isPlaced || undefined}
                                        data-bait={(areBaitsMarked && !confirmed) || undefined}
                                        data-target={(!confirmed && target === place) || undefined}
                                        data-latest={latest === place || undefined}
                                        {...(!confirmed && dropProps(() => place))}
                                    >
                                        {card(categories[place], styles.name)}
                                        {confirmed ? (
                                            valueCard(confirmed.item)
                                        ) : isPlaced ? (
                                            <Movable
                                                label={t('match.choose', {
                                                    name: itemName(values[placed.item] ?? {}),
                                                })}
                                                itemProps={itemProps(placed.item)}
                                            >
                                                {valueCard(placed.item)}
                                            </Movable>
                                        ) : onPlace ? (
                                            <button
                                                type="button"
                                                className={`${styles.place} bm-match-place`}
                                                aria-label={t('match.put', { name })}
                                                disabled={!isHolding}
                                                onClick={() => placeAt(place)}
                                            >
                                                {isHolding && <Icon name="plus" />}
                                            </button>
                                        ) : (
                                            <div className={`${styles.place} bm-match-place`}>
                                                {areBaitsMarked && bait}
                                            </div>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                </section>
                {freeValues.length > 0 && (
                    <section
                        className={`${styles.side} ${styles.values} bm-match-values`}
                        aria-label={valueLabel}
                    >
                        {heading(valueLabel, round.valueBaits.length)}
                        <ul className={`${styles.list} ${boardStyles.scroller}`}>
                            {freeValues.map((item) => {
                                const name = itemName(values[item] ?? {});
                                const canShow = onShow && missing.includes(item);
                                return (
                                    <li key={item} data-bait={areBaitsMarked || undefined}>
                                        <Movable
                                            label={
                                                canShow
                                                    ? t('match.show', { name })
                                                    : t('match.choose', { name })
                                            }
                                            itemProps={itemProps(item)}
                                            onClick={canShow ? () => onShow(item) : undefined}
                                        >
                                            {valueCard(item)}
                                        </Movable>
                                        {areBaitsMarked && bait}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                )}
            </div>
        </div>
    );
}
