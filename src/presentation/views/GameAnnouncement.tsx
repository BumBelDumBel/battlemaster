import { useTexts } from '../i18n/texts.ts';
import styles from './GameAnnouncement.module.css';

interface GameAnnouncementProps {
    number: number;
    name: string;
}

/** The animation is made purely with CSS, so that skins can replace it. The host moves on after 5 seconds. */
export function GameAnnouncement({ number, name }: GameAnnouncementProps) {
    const t = useTexts();
    return (
        <div className={`${styles.announcement} bm-announcement`}>
            <p className={`${styles.number} bm-announcement-number`}>{t('battle.gameNumber', { number })}</p>
            <div className={`${styles.line} bm-announcement-line`} />
            <h2 className={`${styles.name} bm-announcement-name`}>{name}</h2>
        </div>
    );
}
