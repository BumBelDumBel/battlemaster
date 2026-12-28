import { useState } from 'react';
import type { BattleEditor } from '@/application/editing/BattleEditor.ts';
import { useTexts } from '../i18n/texts.ts';
import { useFileErrorText } from '../state/fileErrors.ts';
import { useServices } from '../state/services.ts';
import { Button } from '../widgets/Button.tsx';
import { TextField } from '../widgets/Fields.tsx';
import { Notice } from '../widgets/Notice.tsx';
import { Popup } from '../widgets/Popup.tsx';

interface CreatePopupProps {
    onOpen(editor: BattleEditor): void;
    onCancel(): void;
}

export function CreatePopup({ onOpen, onCancel }: CreatePopupProps) {
    const t = useTexts();
    const fileErrorText = useFileErrorText();
    const { files, createBattle, editBattle, logger } = useServices();
    const [name, setName] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const openExisting = async () => {
        try {
            const file = await files.open('battle');
            if (!file) return;
            setIsLoading(true);
            onOpen(await editBattle(file));
        } catch (reason) {
            logger.warn('Opening the battle failed', reason);
            setError(fileErrorText(reason));
            setIsLoading(false);
        }
    };

    return (
        <Popup
            icon="edit"
            title={t('create.title')}
            onCancel={onCancel}
            onSubmit={() => {
                if (name.trim()) onOpen(createBattle(name.trim()));
            }}
            actions={
                <>
                    <Button onClick={onCancel}>{t('common.cancel')}</Button>
                    <Button type="submit" look="primary" disabled={!name.trim() || isLoading}>
                        {t('create.createNew')}
                    </Button>
                </>
            }
        >
            <TextField label={t('create.name')} value={name} onChange={setName} autoFocus />
            <p>{t('create.or')}</p>
            <div>
                <Button icon="file" disabled={isLoading} onClick={() => void openExisting()}>
                    {isLoading ? t('common.loading') : t('create.open')}
                </Button>
            </div>
            {error && <Notice tone="error">{error}</Notice>}
        </Popup>
    );
}
