import type { ReactNode } from 'react';
import type { LoadedBattle } from '@/application/battle/loadBattle.ts';
import type { BattleView } from '@/application/protocol/battleView.ts';
import { useTexts } from '../i18n/texts.ts';
import { TopBar } from '../widgets/TopBar.tsx';
import styles from './BattleScreen.module.css';
import { BattleTheme } from './BattleTheme.tsx';

function useTitle({ phase, game }: BattleView): string {
    const t = useTexts();
    if (phase === 'lobby') return t('lobby.title');
    if (phase === 'gameResults' || phase === 'battleResults' || !game) return t('results.title');
    return t('battle.gameTitle', { number: game.index + 1, name: game.name });
}

interface BattleScreenProps {
    view: BattleView;
    /** Null as long as a player has not chosen the file. */
    battle: LoadedBattle | null;
    ping?: number | null;
    onBack(): void;
    topBarExtra?: ReactNode;
    /** Important messages, shown above everything else. */
    notices?: ReactNode;
    children: ReactNode;
}

/** The frame around everything from the lobby up to the final results. */
export function BattleScreen({
    view,
    battle,
    ping,
    onBack,
    topBarExtra,
    notices,
    children,
}: BattleScreenProps) {
    const title = useTitle(view);
    return (
        <div className={`${styles.screen} bm-battle`} data-phase={view.phase}>
            {battle && <BattleTheme battle={battle} />}
            <TopBar title={title} onBack={onBack} ping={ping}>
                {topBarExtra}
            </TopBar>
            <div className={styles.content}>
                <div className={styles.notices}>{notices}</div>
                <main className={styles.view}>{children}</main>
            </div>
        </div>
    );
}
