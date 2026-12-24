import { createContext, use, type ReactNode } from 'react';
import styles from './GameStage.module.css';
import { Stage } from './Stage.tsx';

/** What the battle adds to the view of every game. */
export interface StageFrame {
    /** Game and round, shown above everything else. */
    header: ReactNode;
    /** The button for moving on. Only the host has one, and only as soon as the round is over. */
    nextButton: ReactNode;
}

export const StageFrameContext = createContext<StageFrame>({ header: null, nextButton: null });

interface GameStageProps {
    /** The largest part of the screen, e.g. the question. */
    main: ReactNode;
    /** Everything the player or host can do. */
    side: ReactNode;
    /** What the host has to see during the whole round, e.g. the solution. */
    notes?: ReactNode;
}

/** The common layout of all games. Host and players are shown around it by the battle. */
export function GameStage({ main, side, notes }: GameStageProps) {
    const { header, nextButton } = use(StageFrameContext);
    return (
        <Stage
            className="bm-round"
            notes={notes}
            side={
                <>
                    <div className={styles.panel}>{side}</div>
                    {nextButton}
                </>
            }
        >
            {header}
            <div className={styles.main}>{main}</div>
        </Stage>
    );
}
