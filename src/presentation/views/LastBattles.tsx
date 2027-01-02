import { useEffect, useState } from 'react';
import type { PickedFile } from '@/application/ports/files.ts';
import { LastBattleError, type LastBattle } from '@/application/ports/storage.ts';
import { useTexts } from '../i18n/texts.ts';
import { useServices } from '../state/services.ts';
import { Button } from '../widgets/Button.tsx';
import { Icon } from '../widgets/Icon.tsx';
import { Notice } from '../widgets/Notice.tsx';
import styles from './LastBattles.module.css';

interface LastBattlesProps {
    /** `readwrite` if the file will also be saved, so that the browser only asks once. */
    mode: 'read' | 'readwrite';
    disabled: boolean;
    onOpen(file: PickedFile): void;
}

interface Failure {
    battle: LastBattle;
    reason: 'missing' | 'denied' | 'unexpected';
}

/** Battles that can be opened again without looking for their files. Nothing if there are none. */
export function LastBattles({ mode, disabled, onOpen }: LastBattlesProps) {
    const t = useTexts();
    const { lastBattles, logger } = useServices();
    const [battles, setBattles] = useState<readonly LastBattle[]>([]);
    const [failure, setFailure] = useState<Failure | null>(null);

    useEffect(() => {
        if (!lastBattles.isSupported) return;
        let isCurrent = true;
        lastBattles.list().then(
            (found) => {
                if (isCurrent) setBattles(found);
            },
            (error: unknown) => logger.warn('The last battles could not be read', error),
        );
        return () => {
            isCurrent = false;
        };
    }, [lastBattles, logger]);

    const open = async (battle: LastBattle) => {
        setFailure(null);
        try {
            onOpen(await lastBattles.open(battle.id, mode));
        } catch (error) {
            logger.warn('A last battle could not be opened', error);
            setFailure({ battle, reason: error instanceof LastBattleError ? error.code : 'unexpected' });
        }
    };
    const forget = ({ id }: LastBattle) => {
        setFailure((old) => (old?.battle.id === id ? null : old));
        setBattles((old) => old.filter((battle) => battle.id !== id));
        lastBattles
            .forget(id)
            .catch((error: unknown) => logger.warn('A last battle could not be removed', error));
    };

    if (battles.length === 0) return null;
    return (
        <section className={styles.area} aria-label={t('lastBattles.title')}>
            <h3 className={styles.title}>{t('lastBattles.title')}</h3>
            <ul className={styles.list}>
                {battles.map((battle) => {
                    const { id, name, fileName, lastUsed } = battle;
                    const shownName = name.trim() || t('creator.unnamed');
                    const date = new Date(lastUsed).toLocaleString('en-GB', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                    });
                    return (
                        <li key={id} className={styles.battle}>
                            <button
                                type="button"
                                className={styles.open}
                                disabled={disabled}
                                onClick={() => void open(battle)}
                            >
                                <strong>{shownName}</strong>
                                <span>{t('lastBattles.details', { file: fileName, date })}</span>
                            </button>
                            <button
                                type="button"
                                className={styles.remove}
                                aria-label={t('lastBattles.remove', { name: shownName })}
                                title={t('lastBattles.removeHint')}
                                onClick={() => forget(battle)}
                            >
                                <Icon name="close" />
                            </button>
                        </li>
                    );
                })}
            </ul>
            {failure && (
                <Notice
                    tone="error"
                    actions={
                        failure.reason === 'missing' && (
                            <Button onClick={() => forget(failure.battle)}>
                                {t('lastBattles.removeEntry')}
                            </Button>
                        )
                    }
                >
                    {t(`lastBattles.failures.${failure.reason}`, { file: failure.battle.fileName })}
                </Notice>
            )}
        </section>
    );
}
