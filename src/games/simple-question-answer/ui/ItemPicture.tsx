import { assetField } from '@/application/battle/findProblems.ts';
import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { useFieldProblem } from '@/presentation/state/fieldProblems.ts';
import { useFileDrop } from '@/presentation/state/useFileDrop.ts';
import { useMediaImport } from '@/presentation/state/useMediaImport.ts';
import { IconButton } from '@/presentation/widgets/Button.tsx';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { ImportMessages } from '@/presentation/widgets/ImportMessages.tsx';
import { ItemImage } from '@/presentation/widgets/ItemCard.tsx';
import { ProblemMessages } from '@/presentation/widgets/ProblemArea.tsx';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';

interface ItemPictureProps {
    label: string;
    path: string | undefined;
    media: MediaImporter;
    /** Null removes the picture. */
    onChange(path: string | null): void;
}

/** A small button that chooses the picture of an item, or shows it. */
export function ItemPicture({ label, path, media, onChange }: ItemPictureProps) {
    const t = useGameTexts();
    const { problem, attributes } = useFieldProblem(path === undefined ? undefined : assetField(path));
    const { results, isImporting, importFiles, choose } = useMediaImport(media, 'image', ([file]) => {
        if (file) onChange(file.path);
    });
    const dropArea = useFileDrop((files) => {
        if (files.length !== 1) return false;
        void importFiles(files);
        return true;
    });
    return (
        <div className={styles.itemPicture} {...attributes} {...dropArea}>
            <button
                type="button"
                className={styles.pictureButton}
                aria-label={label}
                title={path ?? t('items.choosePicture')}
                disabled={isImporting}
                onClick={() => void choose(false)}
            >
                {path === undefined ? (
                    <Icon name="image" />
                ) : problem ? (
                    <Icon name="fileMissing" />
                ) : (
                    <ItemImage path={path} assets={media} />
                )}
            </button>
            {path !== undefined && (
                <IconButton
                    icon="close"
                    label={t('items.removePicture', { name: label })}
                    onClick={() => onChange(null)}
                />
            )}
            {problem && <ProblemMessages problem={problem} />}
            <ImportMessages results={results} accepts="image" />
        </div>
    );
}
