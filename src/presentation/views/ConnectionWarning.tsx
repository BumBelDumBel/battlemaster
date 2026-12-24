import { useEffect, useState } from 'react';
import { useTexts } from '../i18n/texts.ts';
import { useServices } from '../state/services.ts';
import { Notice } from '../widgets/Notice.tsx';

/** Tells people in advance if their browser cannot connect to others, instead of letting them try in vain. */
export function ConnectionWarning() {
    const t = useTexts();
    const { canConnect } = useServices();
    const [isBlocked, setIsBlocked] = useState(false);

    useEffect(() => {
        let isObsolete = false;
        void canConnect().then((isPossible) => {
            if (!isObsolete) setIsBlocked(!isPossible);
        });
        return () => {
            isObsolete = true;
        };
    }, [canConnect]);

    if (!isBlocked) return null;
    return (
        <Notice tone="warning">
            <p>{t('connection.blocked')}</p>
            <p>{t('connection.blockedReason')}</p>
        </Notice>
    );
}
