import { useLayoutEffect, useRef, useState } from 'react';
import type { ImportOutcome } from '@/application/editing/BattleEditor.ts';
import type { NamedFile } from '@/application/ports/files.ts';
import type { AcceptedMedia } from '@/domain/media/mediaFormats.ts';
import type { MediaImporter } from '../gameModules/gameUi.ts';

export type ImportedFile = Extract<ImportOutcome, { type: 'imported' }>;

export interface ImportResult {
    name: string;
    outcome: ImportOutcome;
}

/** One after another, so that the order stays the same. */
export async function importAll(
    media: MediaImporter,
    accepts: AcceptedMedia,
    files: readonly NamedFile[],
): Promise<ImportResult[]> {
    const results: ImportResult[] = [];
    for (const file of files) results.push({ name: file.name, outcome: await media.add(accepts, file) });
    return results;
}

/** Adds files to the battle, and passes on those that can be used. */
export function useMediaImport(
    media: MediaImporter,
    accepts: AcceptedMedia,
    /** With the original names of the files, which can be different from those in the battle. */
    onImported: (files: ImportedFile[], names: string[]) => void,
) {
    const [results, setResults] = useState<readonly ImportResult[]>([]);
    const [isImporting, setIsImporting] = useState(false);

    // Importing takes a while. Until then, the user might have changed something else, or removed the field.
    const latest = useRef<typeof onImported | null>(null);
    useLayoutEffect(() => {
        latest.current = onImported;
        return () => {
            latest.current = null;
        };
    }, [onImported]);

    const importFiles = async (files: readonly NamedFile[]) => {
        if (files.length === 0) return;
        setIsImporting(true);
        const finished = await importAll(media, accepts, files);
        setIsImporting(false);
        setResults(finished);
        const imported = finished.flatMap(({ name, outcome }) =>
            outcome.type === 'imported' ? [{ name, outcome }] : [],
        );
        if (imported.length === 0) return;
        latest.current?.(
            imported.map(({ outcome }) => outcome),
            imported.map(({ name }) => name),
        );
    };

    return {
        /** Whatever happened to the files of the last import. */
        results,
        isImporting,
        importFiles,
        choose: async (many: boolean) => importFiles(await media.choose(accepts, many)),
    };
}
