import type { BattleView } from '@/application/protocol/battleView.ts';
import { useTexts } from '../i18n/texts.ts';
import styles from './GameAnnouncement.module.css';

interface GameAnnouncementProps {
    game: BattleView['game'];
}

/** Covers the whole screen, but host and players can still be seen behind it. The animation is made purely with CSS, so that skins can replace it. The host moves on after 5 seconds. */
export function GameAnnouncement({ game }: GameAnnouncementProps) {
    const t = useTexts();
    return (
        <main className={`${styles.announcement} bm-announcement`}>
            <p className={`${styles.number} bm-announcement-number`}>
                {game?.isTiebreaker
                    ? t('battle.tiebreakerGame')
                    : t('battle.gameNumber', { number: (game?.index ?? 0) + 1 })}
            </p>
            <div className={`${styles.line} bm-announcement-line`} />
            <h2 className={`${styles.name} bm-announcement-name`}>{game?.name}</h2>
        </main>
    );
}
