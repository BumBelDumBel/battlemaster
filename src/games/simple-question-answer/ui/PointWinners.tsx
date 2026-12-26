import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { useNames } from '@/presentation/state/useNames.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';

interface PointWinnersProps {
    correct: readonly string[];
    players: readonly PlayerInfo[];
}

export function PointWinners({ correct, players }: PointWinnersProps) {
    const t = useGameTexts();
    const names = useNames(players);
    return (
        <p className={styles.status} role="status">
            {correct.length === 0
                ? t('play.nobody')
                : t(correct.length === 1 ? 'play.point' : 'play.points', { names: names(correct) })}
        </p>
    );
}
