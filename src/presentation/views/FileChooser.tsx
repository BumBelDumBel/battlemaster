import type { PlayerSession, PlayerState } from '@/application/playing/PlayerSession.ts';
import { useTexts } from '../i18n/texts.ts';
import { useFileErrorText } from '../state/fileErrors.ts';
import { useServices } from '../state/services.ts';
import { Button } from '../widgets/Button.tsx';
import { Notice } from '../widgets/Notice.tsx';

interface FileChooserProps {
    session: PlayerSession;
    file: PlayerState['file'];
    battleName: string;
}

/** Players have to choose the same .battle file that the host uses. */
export function FileChooser({ session, file, battleName }: FileChooserProps) {
    const t = useTexts();
    const fileErrorText = useFileErrorText();
    const { files } = useServices();

    const choose = async () => {
        const picked = await files.open('battle');
        if (picked) await session.chooseFile(picked.content, picked.name);
    };

    const isChecking = file.type === 'checking';
    return (
        <>
            <p>{t('file.text', { name: battleName })}</p>
            {file.type === 'different' && <Notice tone="error">{t('file.different')}</Notice>}
            {file.type === 'broken' && <Notice tone="error">{fileErrorText(file.error)}</Notice>}
            <Button look="primary" icon="file" disabled={isChecking} onClick={() => void choose()}>
                {isChecking ? t('file.checking') : t('file.choose')}
            </Button>
        </>
    );
}
