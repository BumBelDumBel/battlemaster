import { useTexts } from '../i18n/texts.ts';
import { useServices } from '../state/services.ts';
import { Button } from '../widgets/Button.tsx';
import { Icon } from '../widgets/Icon.tsx';
import styles from './MainMenu.module.css';

interface MainMenuProps {
    username: string | null;
    onChangeName(): void;
    onCreate(): void;
    onHost(): void;
    onJoin(): void;
    onCheckBrowser(): void;
}

export function MainMenu({
    username,
    onChangeName,
    onCreate,
    onHost,
    onJoin,
    onCheckBrowser,
}: MainMenuProps) {
    const t = useTexts();
    const { appVersion } = useServices();
    const choices = [
        { key: 'create', icon: 'edit', action: onCreate },
        { key: 'host', icon: 'play', action: onHost },
        { key: 'join', icon: 'players', action: onJoin },
    ] as const;
    return (
        <main className={`${styles.menu} bm-main-menu`}>
            <div className={styles.center}>
                <div className={styles.heading}>
                    <h1 className={styles.title}>{t('menu.title')}</h1>
                    <p className={styles.subtitle}>{t('menu.subtitle')}</p>
                </div>
                <div className={styles.choices}>
                    {choices.map(({ key, icon, action }) => (
                        <button
                            key={key}
                            type="button"
                            className={styles.choice}
                            data-choice={key}
                            onClick={action}
                        >
                            <span className={styles.choiceIcon}>
                                <Icon name={icon} />
                            </span>
                            <span className={styles.choiceTitle}>{t(`menu.${key}`)}</span>
                            <span className={styles.choiceHint}>{t(`menu.${key}Hint`)}</span>
                        </button>
                    ))}
                </div>
            </div>
            {username !== null && (
                <footer className={styles.footer}>
                    <span>{t('menu.playingAs', { name: username })}</span>
                    <Button icon="edit" onClick={onChangeName}>
                        {t('menu.changeName')}
                    </Button>
                    <Button icon="check" onClick={onCheckBrowser}>
                        {t('menu.checkBrowser')}
                    </Button>
                </footer>
            )}
            <p className={styles.version}>{t('menu.version', { version: appVersion })}</p>
        </main>
    );
}
