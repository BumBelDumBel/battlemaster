import type { ReactNode } from 'react';
import type { Item } from '@/domain/items.ts';
import { useTexts } from '@/presentation/i18n/texts.ts';
import type { Pictures } from '@/presentation/state/usePictures.ts';
import boardStyles from '@/presentation/widgets/Board.module.css';
import { Icon, type IconName } from '@/presentation/widgets/Icon.tsx';
import styles from './Overview.module.css';

export interface OverviewEntry {
    key: number;
    item: Item;
    icon: IconName;
    /** Behind the text, e.g. a value. */
    addition?: string;
    /** Shown in the color for wrong answers. */
    isWrong: boolean;
    /** What the icon means, for screen readers. */
    meaning: string;
    details: readonly { text: string; tone?: 'right' | 'wrong' }[];
}

const MANY = 15;

/** Everything that was played in the round. */
export function Overview({
    label,
    entries,
    pictures,
    empty,
}: {
    label: string;
    entries: readonly OverviewEntry[];
    pictures: Pictures;
    /** Shown if nothing was played. */
    empty: ReactNode;
}) {
    const t = useTexts();
    if (entries.length === 0) return empty;
    return (
        <div className={boardStyles.area} data-wide={entries.length > 8 || undefined}>
            <ol
                className={`${styles.list} ${boardStyles.scroller} bm-overview`}
                aria-label={label}
                data-dense={entries.length > MANY || undefined}
            >
                {entries.map(({ key, item, icon, isWrong, meaning, addition, details }) => {
                    const picture = item.image === undefined ? undefined : pictures[item.image];
                    return (
                        <li key={key} className={`${styles.entry} bm-overview-entry`}>
                            <span
                                className={styles.mark}
                                data-wrong={isWrong || undefined}
                                role="img"
                                aria-label={meaning}
                            >
                                <Icon name={icon} />
                            </span>
                            {picture?.status === 'loaded' && (
                                <img className={styles.picture} src={picture.url} alt={t('media.image')} />
                            )}
                            <span className={styles.words}>
                                <span>
                                    {item.text}
                                    {addition !== undefined && ' '}
                                    {addition !== undefined && (
                                        <span className={styles.addition}>{addition}</span>
                                    )}
                                </span>
                                {details.map(({ text, tone }) => (
                                    <span
                                        key={text}
                                        className={styles.detail}
                                        data-right={tone === 'right' || undefined}
                                        data-wrong={tone === 'wrong' || undefined}
                                    >
                                        {text}
                                    </span>
                                ))}
                            </span>
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}
