import { useMemo } from 'react';
import type { BattleEditor, EditorState } from '@/application/editing/BattleEditor.ts';
import type { PointAllocation } from '@/domain/battle/pointAllocation.ts';
import { useTexts } from '../../i18n/texts.ts';
import { Card, FieldRow } from '../../widgets/Card.tsx';
import { ChoiceField } from '../../widgets/Choices.tsx';
import { TextArea, TextField } from '../../widgets/Fields.tsx';
import { MediaField } from '../../widgets/MediaField.tsx';
import { IntegerField } from '../../widgets/NumberField.tsx';
import { createMediaImporter } from './createMediaImporter.ts';
import styles from './Creator.module.css';
import { SkinEditor } from './SkinEditor.tsx';
import { WinConditionEditor } from './WinConditionEditor.tsx';

const BATTLE = { type: 'battle' } as const;
const POINT_ALLOCATIONS: readonly PointAllocation[] = ['constant', 'linear'];

export function GeneralSettings({ editor, state }: { editor: BattleEditor; state: EditorState }) {
    const t = useTexts();
    const { battle, skinCss } = state.draft;

    const media = useMemo(() => createMediaImporter(editor, BATTLE), [editor]);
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
            <section className={styles.section}>
                <Card icon="trophy" title={t('creator.aboutBattle')}>
                    <TextField
                        label={t('creator.name')}
                        name="name"
                        value={battle.name}
                        onChange={(name) => editor.updateBattle({ name })}
                    />
                    <TextArea
                        label={t('creator.description')}
                        hint={t('creator.descriptionHint')}
                        value={battle.description}
                        onChange={(description) => editor.updateBattle({ description })}
                    />
                </Card>
                <Card icon="players" title={t('creator.playersCard')} hint={t('creator.playersHint')}>
                    <FieldRow>
                        <IntegerField
                            label={t('creator.playersMin')}
                            name="playersMin"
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
                            name="playersMax"
                            min={battle.playersMin}
                            value={battle.playersMax}
                            onChange={(playersMax) => editor.updateBattle({ playersMax })}
                        />
                    </FieldRow>
                </Card>
                <Card icon="star" title={t('creator.winningBattle')}>
                    <WinConditionEditor
                        of="battle"
                        value={battle.winCondition}
                        onChange={(winCondition) => editor.updateBattle({ winCondition })}
                    />
                    <ChoiceField
                        label={t('creator.pointAllocation')}
                        value={battle.pointAllocation}
                        options={POINT_ALLOCATIONS.map((value) => ({
                            value,
                            label: t(`creator.pointAllocations.${value}`),
                        }))}
                        onChange={(pointAllocation) => editor.updateBattle({ pointAllocation })}
                    />
                </Card>
                <SkinEditor editor={editor} target={BATTLE} skinCss={skinCss} assets={state.draft.assets}>
                    <div className={styles.pair}>
                        {(['logo', 'background'] as const).map((name) => (
                            <MediaField
                                key={name}
                                kind="image"
                                accepts="image"
                                label={t(`creator.${name}`)}
                                path={battle.assets[name]}
                                media={media}
                                onChange={({ path }) => setAsset(name, path)}
                                onRemove={() => setAsset(name, undefined)}
                            />
                        ))}
                    </div>
                </SkinEditor>
            </section>
        </>
    );
}
