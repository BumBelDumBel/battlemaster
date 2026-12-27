import { FileFormatError } from '@/domain/files/fileFormat.ts';
import { checkProgressFits, readProgress, type Progress } from '@/domain/files/progressFile.ts';
import type { GameCatalog } from '../gameModules/gameLogic.ts';
import type { ArchiveFormat } from '../ports/archive.ts';
import type { BackupStore, BattleFileStore } from '../ports/storage.ts';
import type { Logger } from '../ports/system.ts';
import { findProblems, type Problem } from './findProblems.ts';
import { loadBattle, type LoadedBattle } from './loadBattle.ts';

/** Everything the host does with files before a battle can be hosted. */

export interface HostingDependencies {
    archiveFormat: ArchiveFormat;
    catalog: GameCatalog;
    battleFiles: BattleFileStore;
    backups: BackupStore;
    logger: Logger;
}

export interface OpenedBattle {
    battle: LoadedBattle;
    /** If there are any, the battle cannot be hosted. */
    errors: Problem[];
    /** Backup of an unfinished battle that fits to the file. */
    backup: Progress | null;
}

export function readFittingProgress(text: string, fileName: string, loaded: LoadedBattle): Progress {
    const progress = readProgress(text, fileName);
    const { fingerprint, battle, games } = loaded;
    const roundCounts = games.map(({ logic, game }) => logic.getRounds(game).length);
    const { id, tiebreakerCount } = battle;
    checkProgressFits(progress, { id, fingerprint, roundCounts, tiebreakerCount }, fileName);
    return progress;
}

async function findBackup(
    loaded: LoadedBattle,
    { backups, logger }: HostingDependencies,
): Promise<Progress | null> {
    try {
        const text = await backups.find(loaded.battle.id);
        return text === null ? null : readFittingProgress(text, 'backup', loaded);
    } catch (error) {
        // Most of the time, the battle was simply finished or edited since then.
        if (!(error instanceof FileFormatError)) logger.warn('The backup could not be read', error);
        return null;
    }
}

/** Fails with a FileFormatError if the file is broken. */
export async function openForHosting(
    file: Blob,
    fileName: string,
    dependencies: HostingDependencies,
): Promise<OpenedBattle> {
    const { archiveFormat, catalog, battleFiles, logger } = dependencies;
    const opened = await loadBattle(file, fileName, archiveFormat, catalog);
    const errors = findProblems(opened).filter(({ severity }) => severity === 'error');
    if (errors.length > 0) return { battle: opened, errors, backup: null };

    // The original could be changed while playing, e.g. in the Creator. The copy always stays readable.
    const battle = await battleFiles
        .keep(opened.fingerprint, file)
        .then((copy) => loadBattle(copy, fileName, archiveFormat, catalog))
        .catch((error: unknown) => {
            logger.warn('The battle file could not be kept in the browser', error);
            return opened;
        });
    return { battle, errors, backup: await findBackup(battle, dependencies) };
}
