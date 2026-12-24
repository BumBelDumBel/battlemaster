import { createContext, use, type ReactNode } from 'react';
import styles from './GameStage.module.css';
import { HostTile } from './PlayerTile.tsx';

/** What the battle adds to the view of every game. */
export interface StageFrame {
    hostName: string;
    isHost: boolean;
    /** The button for moving on. Only the host has one, and only as soon as the round is over. */
    nextButton: ReactNode;
}

export const StageFrameContext = createContext<StageFrame>({
    hostName: '',
    isHost: false,
    nextButton: null,
});

interface GameStageProps {
    /** The largest part of the screen, e.g. the question. */
    main: ReactNode;
    /** Everything the player or host can do. */
    side: ReactNode;
}

/** The common layout of all games. The players are shown below by the battle. */
export function GameStage({ main, side }: GameStageProps) {
    const { hostName, isHost, nextButton } = use(StageFrameContext);
    return (
        <div className={`${styles.stage} bm-stage`}>
            <div className={styles.main}>{main}</div>
            <aside className={`${styles.side} bm-side`}>
                <div className={styles.host}>
                    {/* The host needs the space for the answers, and knows their own name. */}
                    {!isHost && <HostTile name={hostName} />}
                </div>
                <div className={styles.panel}>{side}</div>
                {nextButton}
            </aside>
        </div>
    );
}
