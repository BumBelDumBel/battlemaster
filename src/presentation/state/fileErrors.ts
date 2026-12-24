import { FileFormatError } from '@/domain/files/fileFormat.ts';
import { useTexts } from '../i18n/texts.ts';

/** Explains in understandable words why a file cannot be used. */
export function useFileErrorText(): (error: unknown) => string {
    const t = useTexts();
    return (error) =>
        error instanceof FileFormatError
            ? t(`fileErrors.${error.code}`, { file: error.file, field: error.field })
            : t('fileErrors.unexpected');
}
