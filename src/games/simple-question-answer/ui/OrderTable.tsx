import type { CSSProperties } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { Avatar } from '@/presentation/widgets/Avatar.tsx';
import { avatarColor } from '@/presentation/widgets/avatarColor.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { ItemImage } from '@/presentation/widgets/ItemCard.tsx';
import type { Answers } from '../logic/judging.ts';
import { countInPlace } from '../logic/order.ts';
import type { OrderType } from '../logic/schema.ts';
import { itemLetter } from './formatAnswer.ts';
import { OrderLegend } from './OrderBoard.tsx';
import styles from './OrderTable.module.css';
import { useGameTexts } from './texts.ts';

/** With more players, there is no space for their names. */
const MAX_NAMES = 6;

interface OrderTableProps {
    answerType: OrderType;
    /** Of everyone who was revealed. The host knows all of them. */
    orders: Answers;
    /** Whose orders players cannot see yet, if the host looks at the table. */
    hidden?: readonly string[];
    /** The places with their solution. */
    revealed: readonly number[];
    isSolved: boolean;
    /** The host sees everything, also what is not revealed yet. */
    isHost?: boolean;
    players: readonly PlayerInfo[];
    assets: AssetSource;
    /** Only for the host. */
    onReveal?: ((place: number) => void) | undefined;
}

/** Who has put what in which place. The solution is revealed row by row. */
export function OrderTable(props: OrderTableProps) {
    const {
        answerType,
        orders,
        hidden = [],
        revealed,
        isSolved,
        isHost = false,
        players,
        assets,
        onReveal,
    } = props;
    const t = useGameTexts();
    const { items, startLabel, endLabel } = answerType;
    const hasNames = players.length <= MAX_NAMES;
    const hasDetails = items.some(({ detail }) => detail?.trim());
    const orderOf = (id: string) => {
        const answer = orders[id];
        return answer && 'order' in answer ? answer.order : null;
    };
    const labelOf = (place: number) =>
        (place === 0 ? startLabel : place === items.length - 1 ? endLabel : undefined)?.trim();

    return (
        <section className={`${styles.board} bm-order`} aria-label={t('order.title')}>
            <div className={styles.scroll}>
                <table className={`${styles.table} bm-order-table`}>
                    <thead>
                        <tr>
                            <th scope="col">{t('order.place')}</th>
                            {players.map(({ id, name }, index) => (
                                <th
                                    key={id}
                                    scope="col"
                                    className={styles.player}
                                    style={{ '--player-color': avatarColor(index) } as CSSProperties}
                                    title={name}
                                    aria-label={name}
                                >
                                    {hasNames ? (
                                        <span>{name}</span>
                                    ) : (
                                        <Avatar who={index} className={styles.avatar} />
                                    )}
                                </th>
                            ))}
                            <th scope="col">{t('play.solution')}</th>
                            <th scope="col" className={styles.text}>
                                {t('order.itemColumn')}
                            </th>
                            {hasDetails && (
                                <th scope="col" className={styles.text}>
                                    {t('order.detail')}
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {items.map(({ text, image, detail }, place) => {
                            const isRevealed = isSolved || revealed.includes(place);
                            const isVisible = isRevealed || isHost;
                            return (
                                <tr key={place} data-revealed={isRevealed || undefined}>
                                    <th scope="row">
                                        {place + 1}
                                        {labelOf(place) && (
                                            <span className={styles.label}>{labelOf(place)}</span>
                                        )}
                                    </th>
                                    {players.map(({ id }) => (
                                        <PlayerCell
                                            key={id}
                                            answerType={answerType}
                                            order={orderOf(id)}
                                            place={place}
                                            isRevealed={isRevealed}
                                            isHidden={hidden.includes(id)}
                                        />
                                    ))}
                                    <td className={styles.solution}>
                                        {onReveal && !isRevealed ? (
                                            <Button
                                                aria-label={t('order.revealPlace', { place: place + 1 })}
                                                disabled={hidden.length > 0}
                                                onClick={() => onReveal(place)}
                                            >
                                                {itemLetter(answerType, place)}
                                            </Button>
                                        ) : (
                                            isVisible && itemLetter(answerType, place)
                                        )}
                                    </td>
                                    <td className={styles.text}>
                                        {isVisible && (
                                            <div className={styles.item}>
                                                {image !== undefined && (
                                                    <span className={styles.picture}>
                                                        <ItemImage path={image} assets={assets} />
                                                    </span>
                                                )}
                                                {text}
                                            </div>
                                        )}
                                    </td>
                                    {hasDetails && (
                                        <td className={`${styles.text} ${styles.detail}`}>
                                            {isVisible && detail}
                                        </td>
                                    )}
                                </tr>
                            );
                        })}
                    </tbody>
                    {isSolved && (
                        <tfoot>
                            <tr>
                                <th scope="row">{t('order.right')}</th>
                                {players.map(({ id }) => {
                                    const order = orderOf(id);
                                    return <td key={id}>{order ? countInPlace(order).right : 0}</td>;
                                })}
                                <td colSpan={hasDetails ? 3 : 2} />
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
            {/* Otherwise, the table already says it. */}
            {!isSolved && !isHost && <OrderLegend answerType={answerType} assets={assets} phase="open" />}
        </section>
    );
}

interface PlayerCellProps {
    answerType: OrderType;
    order: readonly number[] | null;
    place: number;
    isRevealed: boolean;
    isHidden: boolean;
}

function PlayerCell({ answerType, order, place, isRevealed, isHidden }: PlayerCellProps) {
    const t = useGameTexts();
    const item = order?.[place];
    if (item === undefined) {
        return <td className={styles.covered} aria-label={t('order.covered')} />;
    }
    const isRight = item === place;
    const letter = itemLetter(answerType, item);
    if (!isRevealed) {
        return (
            <td className={styles.given} data-hidden={isHidden || undefined}>
                {letter}
            </td>
        );
    }
    return (
        <td className={styles.given} data-correct={isRight || undefined} data-wrong={!isRight || undefined}>
            <span aria-label={t(isRight ? 'order.isRight' : 'order.isWrong', { letter })}>
                {letter}
                <Icon name={isRight ? 'check' : 'close'} />
            </span>
        </td>
    );
}
