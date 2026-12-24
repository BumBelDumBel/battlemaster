import { useMemo } from 'react';
import type { BattleEditor, EditorState } from '@/application/editing/BattleEditor.ts';
import type { PointAllocation } from '@/domain/battle/pointAllocation.ts';
import type { MediaImporter } from '../../gameModules/gameUi.ts';
import { useTexts } from '../../i18n/texts.ts';
import { Button } from '../../widgets/Button.tsx';
import { Dropdown, TextArea, TextField } from '../../widgets/Fields.tsx';
import { MediaField } from '../../widgets/MediaField.tsx';
import { Notice } from '../../widgets/Notice.tsx';
import { IntegerField } from '../../widgets/NumberField.tsx';
import { ProblemList } from '../ProblemList.tsx';
import styles from './Creator.module.css';
import { WinConditionEditor } from './WinConditionEditor.tsx';

const POINT_ALLOCATIONS: readonly PointAllocation[] = ['constant', 'linear'];

export function GeneralSettings({ editor, state }: { editor: BattleEditor; state: EditorState }) {
    const t = useTexts();
    const { battle, skinCss } = state.draft;
    const errors = state.problems.filter(({ severity }) => severity === 'error');
    const warnings = state.problems.filter(({ severity }) => severity === 'warning');

    const media: MediaImporter = useMemo(
        () => ({
            importFile: (kind) => editor.importMedia(kind, { type: 'battle' }),
            load: (path) => {
                const asset = editor.store.getState().draft.assets.get(path);
                return asset ? Promise.resolve(asset) : Promise.reject(new Error(`${path} is missing`));
            },
        }),
        [editor],
    );
    const setAsset = (name: 'logo' | 'background', path: string | undefined) => {
        // The other picture might have been changed while this one was imported.
        const { [name]: _old, ...others } = editor.store.getState().draft.battle.assets;
        editor.updateBattle({ assets: path === undefined ? others : { ...others, [name]: path } });
    };

    return (
        <>
            <header className={styles.header}>
                <h2>{t('creator.general')}</h2>
            </header>
            {errors.length > 0 && (
                <Notice tone="error">
                    <p>{t('creator.problems')}</p>
                    <ProblemList problems={errors} />
                </Notice>
            )}
            {warnings.length > 0 && (
                <Notice tone="warning">
                    <p>{t('creator.warnings')}</p>
                    <ProblemList problems={warnings} />
                </Notice>
            )}
            <section className={styles.section}>
                <TextField
                    label={t('creator.name')}
                    value={battle.name}
                    onChange={(name) => editor.updateBattle({ name })}
                />
                <TextArea
                    label={t('creator.description')}
                    value={battle.description}
                    onChange={(description) => editor.updateBattle({ description })}
                />
                <div className={styles.pair}>
                    <IntegerField
                        label={t('creator.playersMin')}
                        min={1}
                        value={battle.playersMin}
                        onChange={(playersMin) =>
                            editor.updateBattle({
                                playersMin,
                                playersMax: Math.max(playersMin, battle.playersMax),
                            })
                        }
                    />
                    <IntegerField
                        label={t('creator.playersMax')}
                        min={battle.playersMin}
                        value={battle.playersMax}
                        onChange={(playersMax) => editor.updateBattle({ playersMax })}
                    />
                </div>
                <WinConditionEditor
                    of="battle"
                    value={battle.winCondition}
                    onChange={(winCondition) => editor.updateBattle({ winCondition })}
                />
                <Dropdown
                    label={t('creator.pointAllocation')}
                    value={battle.pointAllocation}
                    options={POINT_ALLOCATIONS.map((value) => ({
                        value,
                        label: t(`creator.pointAllocations.${value}`),
                    }))}
                    onChange={(pointAllocation) => editor.updateBattle({ pointAllocation })}
                />
                <div className={styles.pair}>
                    {(['logo', 'background'] as const).map((name) => (
                        <MediaField
                            key={name}
                            kind="image"
                            label={t(`creator.${name}`)}
                            path={battle.assets[name]}
                            media={media}
                            onChange={(path) => setAsset(name, path)}
                            onRemove={() => setAsset(name, undefined)}
                        />
                    ))}
                </div>
                <div className={styles.skin}>
                    <h3>{t('creator.skin')}</h3>
                    <p className={styles.hint}>{t('creator.skinHint')}</p>
                    <div className={styles.buttons}>
                        <Button icon="file" onClick={() => void editor.importSkin()}>
                            {t('creator.importSkin')}
                        </Button>
                        {skinCss !== null && (
                            <Button icon="delete" onClick={() => editor.setSkin(null)}>
                                {t('common.remove')}
                            </Button>
                        )}
                        <span>{skinCss === null ? t('creator.skinNone') : t('creator.skinSet')}</span>
                    </div>
                </div>
            </section>
        </>
    );
}
