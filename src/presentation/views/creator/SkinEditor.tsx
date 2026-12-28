import { useState, type ReactNode } from 'react';
import type { BattleEditor, ImportTarget, SkinFileResult } from '@/application/editing/BattleEditor.ts';
import type { Assets } from '@/application/editing/draft.ts';
import type { NamedFile } from '@/application/ports/files.ts';
import { listSkinAssets } from '@/domain/files/skin.ts';
import { useTexts } from '../../i18n/texts.ts';
import { useFileDrop } from '../../state/useFileDrop.ts';
import { Button } from '../../widgets/Button.tsx';
import { Card } from '../../widgets/Card.tsx';
import { Icon } from '../../widgets/Icon.tsx';
import { Notice } from '../../widgets/Notice.tsx';
import { ProblemArea } from '../../widgets/ProblemArea.tsx';
import styles from './Creator.module.css';

interface SkinEditorProps {
    editor: BattleEditor;
    target: ImportTarget;
    skinCss: string | null;
    /** The files that can be used by the skin. */
    assets: Assets;
    /** The pictures that belong to the look. Shown above the skin.css. */
    children: ReactNode;
}

/** Everything about the look of the battle or of a game: pictures, and a skin.css with the files it uses. */
export function SkinEditor({ editor, target, skinCss, assets, children }: SkinEditorProps) {
    const t = useTexts();
    const [results, setResults] = useState<readonly SkinFileResult[]>([]);
    const paths = listSkinAssets(skinCss ?? '');
    const add = async (files: readonly NamedFile[]) => {
        if (files.length > 0) setResults(await editor.addSkinFiles(target, files));
    };
    const dropArea = useFileDrop((files) => {
        if (skinCss === null) return false;
        void add(files);
        return true;
    });
    const replace = (change: () => void) => {
        setResults([]);
        change();
    };
    const of = target.type;

    return (
        <div className={styles.skinArea} role="group" aria-label={t('creator.skin')} {...dropArea}>
            <Card icon="image" title={t('creator.skin')} hint={t(`creator.lookHints.${of}`)}>
                {children}
                <ProblemArea name="skin" className={styles.skin}>
                    <div className={styles.buttons}>
                        <Button icon="file" onClick={() => replace(() => void editor.importSkin(target))}>
                            {t('creator.importSkin')}
                        </Button>
                        {skinCss !== null && (
                            <Button icon="delete" onClick={() => replace(() => editor.setSkin(target, null))}>
                                {t('common.remove')}
                            </Button>
                        )}
                        <span className={styles.hint}>
                            {t(skinCss === null ? `creator.skinHints.${of}` : `creator.skinSet.${of}`)}
                        </span>
                    </div>
                    {paths.length > 0 && (
                        <>
                            <ul className={styles.skinFiles} aria-label={t('creator.skinFiles')}>
                                {paths.map((path) => {
                                    const isThere = assets.has(path);
                                    return (
                                        <li key={path} data-missing={!isThere || undefined}>
                                            <Icon name={isThere ? 'check' : 'warning'} />
                                            <span>{path}</span>
                                            <span className={styles.hint}>
                                                {t(
                                                    isThere
                                                        ? 'creator.skinFileThere'
                                                        : 'creator.skinFileMissing',
                                                )}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                            <div className={styles.buttons}>
                                <Button
                                    icon="plus"
                                    onClick={() => void editor.chooseSkinFiles().then((files) => add(files))}
                                >
                                    {t('creator.addSkinFiles')}
                                </Button>
                                <span className={styles.hint}>{t('creator.addSkinFilesHint')}</span>
                            </div>
                        </>
                    )}
                </ProblemArea>
                {results.map(
                    ({ name, outcome }, index) =>
                        outcome !== 'added' && (
                            <Notice key={index} tone="warning">
                                <strong>{name}</strong>: {t(`creator.skinFileResults.${outcome}`)}
                            </Notice>
                        ),
                )}
            </Card>
        </div>
    );
}
