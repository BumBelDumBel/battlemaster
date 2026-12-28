import { createContext, use, useState, type ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import { useTexts } from '../i18n/texts.ts';
import { Button } from './Button.tsx';
import { EditMenu } from './EditMenu.tsx';
import styles from './GameStage.module.css';
import type { CorrectPoints } from './PointButtons.tsx';

/** What the battle adds to the view of every game. */
export interface StageFrame {
    roundNumber: string;
    players: readonly PlayerInfo[];
    /** The button for moving on. Only the host has one, and only as soon as the round is over. */
    nextButton: ReactNode;
    /** Only for the host. */
    onCorrect: CorrectPoints | null;
    /** Whether round points can fall below 0. */
    negativePoints: boolean;
}

export const StageFrameContext = createContext<StageFrame>({
    roundNumber: '',
    players: [],
    nextButton: null,
    onCorrect: null,
    negativePoints: false,
});

interface GameStageProps {
    /** The largest part of the screen, e.g. the question. */
    main: ReactNode;
    /** What a player can do. Shown between the players. */
    center?: ReactNode;
    /** What the host has to see and can do. Shown below the tile of the host. */
    side?: ReactNode;
    /** Buttons that the host always needs. Shown next to the tile of the host. */
    hostButtons?: ReactNode;
    /** Additions to the edit menu of the host. */
    editControls?: (player: PlayerInfo) => ReactNode;
    editFooter?: ReactNode;
}

/** The common layout of all games. Host and players are shown around it by the battle. */
export function GameStage({ main, center, side, hostButtons, editControls, editFooter }: GameStageProps) {
    const t = useTexts();
    const { roundNumber, players, nextButton, onCorrect, negativePoints } = use(StageFrameContext);
    const [isEditing, setIsEditing] = useState(false);
    const round = <p className={`${styles.round} bm-round-number`}>{roundNumber}</p>;
    return (
        <>
            <main className={`${styles.main} bm-round`}>{main}</main>
            {onCorrect ? (
                <>
                    <div className={`${styles.hostButtons} bm-host-buttons`}>
                        {round}
                        <Button icon="edit" onClick={() => setIsEditing(true)}>
                            {t('edit.open')}
                        </Button>
                        {hostButtons}
                    </div>
                    <aside className={`${styles.side} bm-side`}>
                        {side}
                        {nextButton}
                    </aside>
                    {isEditing && (
                        <EditMenu
                            players={players}
                            onCorrect={onCorrect}
                            negativePoints={negativePoints}
                            controls={editControls}
                            footer={editFooter}
                            onClose={() => setIsEditing(false)}
                        />
                    )}
                </>
            ) : (
                <>
                    <aside className={`${styles.playerSide} bm-side`}>{round}</aside>
                    <div className={`${styles.center} bm-center`}>{center}</div>
                </>
            )}
        </>
    );
}
