import type { BattleView } from '@/application/protocol/battleView.ts';
import { useNames } from '../state/useNames.ts';
import { useTexts } from '../i18n/texts.ts';
import styles from './GameAnnouncement.module.css';

interface GameAnnouncementProps {
    view: BattleView;
}

/** Covers the whole screen, but host and players can still be seen behind it. The animation is made purely with CSS, so that skins can replace it. The host moves on after 5 seconds. */
export function GameAnnouncement({ view }: GameAnnouncementProps) {
    const t = useTexts();
    const { game, matchPoint, players } = view;
    const names = useNames(players);
    return (
        <main className={`${styles.announcement} bm-announcement`}>
            <p className={`${styles.number} bm-announcement-number`}>
                {game?.isTiebreaker
                    ? t('battle.tiebreakerGame')
                    : t('battle.gameNumber', { number: (game?.index ?? 0) + 1 })}
            </p>
            <div className={`${styles.line} bm-announcement-line`} />
            <h2 className={`${styles.name} bm-announcement-name`}>{game?.name}</h2>
            {matchPoint.length > 0 && (
                <p className={`${styles.matchPoint} bm-announcement-match-point`}>
                    <strong>{t('matchPoint.title')}</strong> {names(matchPoint)}
                </p>
            )}
        </main>
    );
}
