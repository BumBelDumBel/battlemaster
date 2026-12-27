import { useState } from 'react';
import { useTexts } from '../../i18n/texts.ts';
import { Checkbox } from '../../widgets/Fields.tsx';
import { ConfirmDialog } from '../../widgets/Popup.tsx';

interface DeleteDialogProps {
    title: string;
    text: string;
    /** @param askAgain Whether to show this dialog the next time. */
    onConfirm(askAgain: boolean): void;
    onCancel(): void;
}

export function DeleteDialog({ title, text, onConfirm, onCancel }: DeleteDialogProps) {
    const t = useTexts();
    const [askAgain, setAskAgain] = useState(true);
    return (
        <ConfirmDialog
            title={title}
            text={text}
            confirmLabel={t('common.delete')}
            confirmLook="wrong"
            onConfirm={() => onConfirm(askAgain)}
            onCancel={onCancel}
        >
            <Checkbox
                label={t('creator.doNotAskAgain')}
                checked={!askAgain}
                onChange={(checked) => setAskAgain(!checked)}
            />
        </ConfirmDialog>
    );
}
