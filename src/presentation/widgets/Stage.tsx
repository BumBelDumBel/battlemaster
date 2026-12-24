import type { ReactNode } from 'react';
import { classNames } from './classNames.ts';
import styles from './Stage.module.css';

interface StageProps {
    /** The largest part of the screen. */
    children: ReactNode;
    /** Everything the person in front of the screen can do. Shown below the host. */
    side?: ReactNode;
    /** Something the host always has to see. Shown next to the tile of the host. */
    notes?: ReactNode;
    className?: string | undefined;
    sideClassName?: string | undefined;
}

/**
 * What a view adds to the screen of a battle. Host and players are around it and always stay in the same
 * place, see `BattleScreen`.
 */
export function Stage({ children, side, notes, className, sideClassName }: StageProps) {
    return (
        <>
            <main className={classNames(styles.main, className)}>{children}</main>
            {notes && <div className={`${styles.notes} bm-notes`}>{notes}</div>}
            <aside className={classNames(styles.side, 'bm-side', sideClassName)}>{side}</aside>
        </>
    );
}
