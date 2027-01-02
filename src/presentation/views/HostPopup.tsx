import { useState, type ReactNode } from 'react';
import type { OpenedBattle } from '@/application/battle/openBattle.ts';
import type { HostSession } from '@/application/hosting/HostSession.ts';
import type { PickedFile, WritableFile } from '@/application/ports/files.ts';
import type { Progress } from '@/domain/files/progressFile.ts';
import { useTexts } from '../i18n/texts.ts';
import { useFileErrorText } from '../state/fileErrors.ts';
import { useServices } from '../state/services.ts';
import { Button } from '../widgets/Button.tsx';
import { Icon } from '../widgets/Icon.tsx';
import { Notice } from '../widgets/Notice.tsx';
import { Popup } from '../widgets/Popup.tsx';
import { ConnectionWarning } from './ConnectionWarning.tsx';
import styles from './HostPopup.module.css';
import { LastBattles } from './LastBattles.tsx';
import { ProblemList } from './ProblemList.tsx';

interface HostPopupProps {
    username: string;
    onHost(session: HostSession): void;
    onCancel(): void;
}

interface ChosenBattle extends OpenedBattle {
    fileName: string;
}

export function HostPopup({ username, onHost, onCancel }: HostPopupProps) {
    const t = useTexts();
    const fileErrorText = useFileErrorText();
    const services = useServices();
    const { files } = services;

    const [chosen, setChosen] = useState<ChosenBattle | null>(null);
    const [resume, setResume] = useState<{ progress: Progress; fileName: string | null } | null>(null);
    const [isBackupIgnored, setIsBackupIgnored] = useState(false);
    const [target, setTarget] = useState<WritableFile | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState<{ battle?: string; progress?: string }>({});

    const isPlayable = chosen?.errors.length === 0;
    const backup = isPlayable && !resume && !isBackupIgnored ? chosen.backup : null;
    const canHost = isPlayable && !isLoading && !backup && (target !== null || !files.canWrite);

    const attempt = async (key: 'battle' | 'progress', action: () => Promise<void>) => {
        setErrors({});
        try {
            await action();
        } catch (error) {
            services.logger.warn('A file could not be used', error);
            setErrors({ [key]: fileErrorText(error) });
        } finally {
            setIsLoading(false);
        }
    };

    const chooseBattle = (findFile: () => Promise<PickedFile | null> | PickedFile) =>
        attempt('battle', async () => {
            const file = await findFile();
            if (!file) return;
            setIsLoading(true);
            setChosen(null);
            setResume(null);
            // Otherwise, the progress of another battle could be overwritten.
            setTarget(null);
            setIsBackupIgnored(false);
            setChosen({ ...(await services.openForHosting(file)), fileName: file.name });
        });

    const chooseProgress = () =>
        attempt('progress', async () => {
            const file = chosen && (await files.open('progress'));
            if (!file) return;
            const progress = await services.readProgress(file, chosen.battle);
            setResume({ progress, fileName: file.name });
            // The same file is the obvious place for saving the rest of the battle.
            if (file.writable) setTarget(file.writable);
        });

    const chooseTarget = () =>
        attempt('progress', async () => {
            const name = chosen?.battle.battle.name.replace(/[\\/:*?"<>|]/g, '') ?? 'battle';
            const file = await files.chooseTarget('progress', `${name}.bpg`);
            if (file) setTarget(file);
        });

    const host = () => {
        if (!canHost) return;
        const session = services.host({
            battle: chosen.battle,
            hostName: username,
            progressFile: target,
            resume: resume?.progress ?? null,
        });
        onHost(session);
    };

    return (
        <Popup
            icon="play"
            title={t('host.title')}
            onCancel={onCancel}
            onSubmit={host}
            actions={
                <>
                    <Button onClick={onCancel}>{t('common.cancel')}</Button>
                    <Button type="submit" look="primary" disabled={!canHost}>
                        {resume ? t('host.resume') : t('host.start')}
                    </Button>
                </>
            }
        >
            <ConnectionWarning />
            <FileStep
                number={1}
                label={t('host.battleFile')}
                button={t('host.chooseBattle')}
                fileName={isLoading ? t('common.loading') : chosen?.fileName}
                disabled={isLoading}
                onChoose={() => void chooseBattle(() => files.open('battle'))}
            >
                {errors.battle && <Notice tone="error">{errors.battle}</Notice>}
                {!isPlayable && (
                    <LastBattles
                        mode="read"
                        disabled={isLoading}
                        onOpen={(file) => void chooseBattle(() => file)}
                    />
                )}
                {chosen && !isPlayable && (
                    <Notice tone="error">
                        <p>{t('host.notPlayable')}</p>
                        <ProblemList problems={chosen.errors} />
                    </Notice>
                )}
                {backup && (
                    <Notice
                        tone="info"
                        actions={
                            <>
                                <Button onClick={() => setIsBackupIgnored(true)}>
                                    {t('host.ignoreBackup')}
                                </Button>
                                <Button
                                    look="primary"
                                    onClick={() => setResume({ progress: backup, fileName: null })}
                                >
                                    {t('host.useBackup')}
                                </Button>
                            </>
                        }
                    >
                        {t('host.backupFound', { date: new Date(backup.savedAt).toLocaleString('en-GB') })}
                    </Notice>
                )}
            </FileStep>

            <FileStep
                number={2}
                label={t('host.progressFile')}
                button={t('host.chooseProgress')}
                fileName={resume?.fileName ?? undefined}
                disabled={!isPlayable}
                onChoose={() => void chooseProgress()}
            >
                {errors.progress && <Notice tone="error">{errors.progress}</Notice>}
                {resume && (
                    <p>
                        {t('host.resuming', {
                            players: resume.progress.players.map(({ name }) => name).join(', '),
                        })}
                    </p>
                )}
            </FileStep>

            {files.canWrite ? (
                <FileStep
                    number={3}
                    label={t('host.saveTo')}
                    button={t('host.chooseSaveTo')}
                    fileName={target?.name}
                    disabled={!isPlayable}
                    onChoose={() => void chooseTarget()}
                >
                    <p className={styles.hint}>{t('host.saveToHint')}</p>
                </FileStep>
            ) : (
                <p className={styles.hint}>{t('host.saveToDownload')}</p>
            )}
        </Popup>
    );
}

interface FileStepProps {
    number: number;
    label: string;
    button: string;
    fileName: string | undefined;
    disabled: boolean;
    onChoose(): void;
    children?: ReactNode;
}

function FileStep({ number, label, button, fileName, disabled, onChoose, children }: FileStepProps) {
    const t = useTexts();
    return (
        <section className={styles.step} data-disabled={disabled || undefined}>
            <span className={styles.number} data-done={fileName !== undefined || undefined}>
                {fileName === undefined ? number : <Icon name="check" />}
            </span>
            <div className={styles.about}>
                <h3 className={styles.label}>{label}</h3>
                <span className={styles.fileName} data-empty={fileName === undefined || undefined}>
                    {fileName ?? t('host.notChosen')}
                </span>
            </div>
            <Button icon="file" disabled={disabled} onClick={onChoose}>
                {button}
            </Button>
            <div className={styles.details}>{children}</div>
        </section>
    );
}
