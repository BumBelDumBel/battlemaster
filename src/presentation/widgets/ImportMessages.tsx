import { extensionsOf, type AcceptedMedia } from '@/domain/media/mediaFormats.ts';
import { useTexts } from '../i18n/texts.ts';
import type { ImportResult } from '../state/useMediaImport.ts';
import { Notice } from './Notice.tsx';

interface ImportMessagesProps {
    results: readonly ImportResult[];
    accepts: AcceptedMedia;
}

/** Explains which files could not be used, and which ones are very large. */
export function ImportMessages({ results, accepts }: ImportMessagesProps) {
    const t = useTexts();
    const textOf = ({ outcome }: ImportResult): string | null => {
        switch (outcome.type) {
            case 'unsupportedFormat':
                return t('media.unsupportedFormat', { formats: extensionsOf(accepts).join(', ') });
            case 'notPlayable':
                return t('media.notPlayable');
            case 'imported':
                return outcome.isLarge ? t('media.large') : null;
        }
    };
    return results.map((result, index) => {
        const text = textOf(result);
        return (
            text !== null && (
                <Notice key={index} tone={result.outcome.type === 'imported' ? 'warning' : 'error'}>
                    <strong>{result.name}</strong>: {text}
                </Notice>
            )
        );
    });
}
