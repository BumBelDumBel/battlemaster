import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { useNames } from '../state/useNames.ts';
import styles from './PointWinners.module.css';
import { useTexts } from '../i18n/texts.ts';

interface PointWinnersProps {
    /** What everyone has got or lost in the round. */
    points: Readonly<Record<string, number>>;
    players: readonly PlayerInfo[];
}

export function PointWinners({ points, players }: PointWinnersProps) {
    const t = useTexts();
    const names = useNames(players);
    const changed = players.filter(({ id }) => points[id]);
    const ids = changed.map(({ id }) => id);
    const text = () => {
        if (changed.length === 0) return t('pointWinners.nobody');
        if (ids.every((id) => points[id] === 1)) {
            return t(changed.length === 1 ? 'pointWinners.point' : 'pointWinners.points', {
                names: names(ids),
            });
        }
        return changed
            .toSorted((a, b) => (points[b.id] ?? 0) - (points[a.id] ?? 0))
            .map(({ id, name }) => {
                const value = points[id] ?? 0;
                return t('pointWinners.change', {
                    name,
                    points: `${value > 0 ? '+' : ''}${formatNumber(value)}`,
                });
            })
            .join(', ');
    };
    return (
        <p className={`${styles.status} bm-point-winners`} role="status">
            {text()}
        </p>
    );
}
