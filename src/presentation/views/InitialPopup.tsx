import { useState } from 'react';
import { USERNAME_MAX_LENGTH, usernameSchema } from '@/domain/players/username.ts';
import { useTexts } from '../i18n/texts.ts';
import { Button } from '../widgets/Button.tsx';
import { TextField } from '../widgets/Fields.tsx';
import { Popup } from '../widgets/Popup.tsx';

interface InitialPopupProps {
    current: string | null;
    onConfirm(username: string): void;
    /** Only possible if there already is a name. */
    onCancel?: (() => void) | undefined;
}

export function InitialPopup({ current, onConfirm, onCancel }: InitialPopupProps) {
    const t = useTexts();
    const [name, setName] = useState(current ?? '');
    const username = usernameSchema.safeParse(name).data;
    return (
        <Popup
            icon="players"
            title={t('name.title')}
            onCancel={onCancel}
            onSubmit={() => {
                if (username !== undefined) onConfirm(username);
            }}
            actions={
                <>
                    {onCancel && <Button onClick={onCancel}>{t('common.cancel')}</Button>}
                    <Button type="submit" look="primary" disabled={username === undefined}>
                        {t('name.confirm')}
                    </Button>
                </>
            }
        >
            <TextField
                label={t('name.label')}
                hint={t('name.hint', { count: name.length, max: USERNAME_MAX_LENGTH })}
                value={name}
                onChange={setName}
                maxLength={USERNAME_MAX_LENGTH}
                autoFocus
            />
        </Popup>
    );
}
