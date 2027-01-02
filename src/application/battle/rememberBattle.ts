import type { WritableFile } from '../ports/files.ts';
import type { LastBattles } from '../ports/storage.ts';
import type { Logger } from '../ports/system.ts';

export interface RememberingDependencies {
    lastBattles: Pick<LastBattles, 'remember'>;
    logger: Logger;
}

/** Puts a battle on top of the list. Without the list, everything else still works, so this never fails. */
export async function rememberBattle(
    name: string,
    file: WritableFile | null,
    { lastBattles, logger }: RememberingDependencies,
): Promise<void> {
    if (!file) return;
    try {
        await lastBattles.remember(name, file);
    } catch (error) {
        logger.warn('The battle could not be added to the last battles', error);
    }
}
