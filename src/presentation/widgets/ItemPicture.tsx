import { assetField } from '@/application/battle/findProblems.ts';
import type { MediaImporter } from '../gameModules/gameUi.ts';
import { useFieldProblem } from '../state/fieldProblems.ts';
import { useFileDrop } from '../state/useFileDrop.ts';
import { useMediaImport } from '../state/useMediaImport.ts';
import { IconButton } from './Button.tsx';
import { Icon } from './Icon.tsx';
import { ImportMessages } from './ImportMessages.tsx';
import { ItemImage } from './ItemCard.tsx';
import { ProblemMessages } from './ProblemArea.tsx';
import styles from './ItemsEditor.module.css';
import { useTexts } from '../i18n/texts.ts';

interface ItemPictureProps {
    label: string;
    path: string | undefined;
    media: MediaImporter;
    /** Null removes the picture. */
    onChange(path: string | null): void;
}

/** A small button that chooses the picture of an item, or shows it. */
export function ItemPicture({ label, path, media, onChange }: ItemPictureProps) {
    const t = useTexts();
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
        <div className={styles.picture} {...attributes} {...dropArea}>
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
