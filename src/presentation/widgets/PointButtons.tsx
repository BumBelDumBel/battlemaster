import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { PointKind } from '@/domain/battle/battle.ts';
import { useTexts } from '../i18n/texts.ts';
import { IconButton } from './Button.tsx';
import styles from './PointButtons.module.css';

export type CorrectPoints = (kind: PointKind, playerId: string, change: number) => void;

interface PointButtonsProps {
    kind: PointKind;
    player: PlayerInfo;
    canBeNegative?: boolean;
    onCorrect: CorrectPoints;
}

/** Lets the host correct the points of a player. */
export function PointButtons({ kind, player, canBeNegative = false, onCorrect }: PointButtonsProps) {
    const t = useTexts();
    return (
        <span className={styles.buttons}>
            <IconButton
                icon="minus"
                label={t(`tile.lower.${kind}`, { name: player.name })}
                disabled={player[kind] === 0 && !canBeNegative}
                onClick={() => onCorrect(kind, player.id, -1)}
            />
            <IconButton
                icon="plus"
                label={t(`tile.raise.${kind}`, { name: player.name })}
                onClick={() => onCorrect(kind, player.id, 1)}
            />
        </span>
    );
}
