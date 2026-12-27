import { NotEditableError } from '@/application/editing/checkEditable.ts';
import { FileFormatError } from '@/domain/files/fileFormat.ts';
import { useGameText, useTexts } from '../i18n/texts.ts';

/** Explains in understandable words why a file cannot be used. */
export function useFileErrorText(): (error: unknown) => string {
    const t = useTexts();
    const gameText = useGameText();
    return (error) => {
        if (error instanceof NotEditableError) {
            const { gameType, code, gameIndex, roundIndex, tiebreakerIndex } = error;
            const game = gameIndex + 1;
            const place =
                tiebreakerIndex === undefined
                    ? t('problems.inRound', { game, round: roundIndex + 1 })
                    : t('problems.inTiebreaker', { game, round: tiebreakerIndex + 1 });
            return t('fileErrors.notEditable', { place, reason: gameText(gameType, `notEditable.${code}`) });
        }
        return error instanceof FileFormatError
            ? t(`fileErrors.${error.code}`, { file: error.file, field: error.field })
            : t('fileErrors.unexpected');
    };
}
