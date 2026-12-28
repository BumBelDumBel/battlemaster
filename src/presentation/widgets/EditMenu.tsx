import type { ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import { useTexts } from '../i18n/texts.ts';
import { Button } from './Button.tsx';
import styles from './EditMenu.module.css';
import { PointButtons, type CorrectPoints } from './PointButtons.tsx';
import { Popup } from './Popup.tsx';

interface EditMenuProps {
    players: readonly PlayerInfo[];
    onCorrect: CorrectPoints;
    negativePoints: boolean;
    /** What else the current game can change for a player. */
    controls?: ((player: PlayerInfo) => ReactNode) | undefined;
    /** What the current game can change for all players at once. */
    footer?: ReactNode;
    onClose(): void;
}

/** Lets the host correct what went wrong in a round. */
export function EditMenu({ players, onCorrect, negativePoints, controls, footer, onClose }: EditMenuProps) {
    const t = useTexts();
    return (
        <Popup
            icon="edit"
            title={t('edit.title')}
            onCancel={onClose}
            onSubmit={onClose}
            actions={
                <>
                    {footer}
                    <Button type="submit" look="primary">
                        {t('edit.done')}
                    </Button>
                </>
            }
        >
            <ul className={`${styles.players} bm-edit-players`}>
                {players.map((player) => (
                    <li key={player.id} className={styles.player}>
                        <span className={styles.name}>{player.name}</span>
                        <span className={styles.points}>
                            <span className={styles.value}>{formatNumber(player.roundPoints)}</span>
                            <PointButtons
                                kind="roundPoints"
                                player={player}
                                canBeNegative={negativePoints}
                                onCorrect={onCorrect}
                            />
                        </span>
                        <span className={styles.controls}>{controls?.(player)}</span>
                    </li>
                ))}
            </ul>
        </Popup>
    );
}
