import { UNIT_TYPES } from '@/domain/numbers/units.ts';
import { toValueItem, type ValueItem } from '@/domain/numbers/valueItems.ts';
import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { AddPictures, PasteItems } from '@/presentation/widgets/AddItems.tsx';
import { Card, FieldRow } from '@/presentation/widgets/Card.tsx';
import { common } from '@/presentation/widgets/commonValue.ts';
import { TextArea, TextField } from '@/presentation/widgets/Fields.tsx';
import { ItemsEditor, MixedItems } from '@/presentation/widgets/ItemsEditor.tsx';
import { ShuffleButton } from '@/presentation/widgets/ShuffleButton.tsx';
import { UnitFields } from '@/presentation/widgets/UnitFields.tsx';
import { UnitValueField } from '@/presentation/widgets/UnitValueField.tsx';
import { addComparedItems, changeUnitType } from '../logic/editing.ts';
import { MAX_COMPARED_ITEMS, MIN_COMPARED_ITEMS, type HigherLowerRound } from '../logic/schema.ts';
import { useGameTexts } from './texts.ts';

interface HigherLowerEditorProps {
    /** More than one if several rounds are edited together. */
    rounds: readonly HigherLowerRound[];
    onChange(change: (round: HigherLowerRound) => HigherLowerRound): void;
    media: MediaImporter;
}

export function HigherLowerEditor({ rounds, onChange, media }: HigherLowerEditorProps) {
    const t = useGameTexts();
    const unitType = common(rounds, (round) => round.unitType);
    const items = common(rounds, (round) => round.items);
    const isFull = items.value.length >= MAX_COMPARED_ITEMS;
    const add = (added: readonly ValueItem[]) =>
        onChange((round) => ({ ...round, items: addComparedItems(round.items, added) }));
    const labelField = (key: 'higherLabel' | 'lowerLabel') => (
        <TextField
            label={t(`higherLower.${key}`)}
            placeholder={t(`higherLower.${key}Example`)}
            {...common(rounds, (round) => round[key] ?? '')}
            onChange={(text) =>
                onChange(({ [key]: _old, ...rest }) => (text === '' ? rest : { ...rest, [key]: text }))
            }
        />
    );
    return (
        <Card icon="upDown" title={t('higherLower.card')}>
            <TextArea
                name="question"
                label={t('higherLower.question')}
                placeholder={t('higherLower.questionExample')}
                {...common(rounds, ({ question }) => question)}
                onChange={(question) => onChange((round) => ({ ...round, question }))}
            />
            <FieldRow>
                <UnitFields
                    unitTypes={UNIT_TYPES}
                    unitType={unitType}
                    unit={common(rounds, (round) => round.unit ?? '')}
                    onUnitType={(type) => onChange((round) => changeUnitType(round, type))}
                    onUnit={(unit) => onChange((round) => ({ ...round, unit }))}
                />
            </FieldRow>
            <FieldRow>
                {labelField('higherLabel')}
                {labelField('lowerLabel')}
            </FieldRow>
            {items.isMixed || unitType.isMixed ? (
                <MixedItems text={t('editor.differentItems')} />
            ) : (
                <ItemsEditor<ValueItem>
                    name="items"
                    label={t('editor.items')}
                    hint={t('higherLower.itemsHint')}
                    items={items.value}
                    min={MIN_COMPARED_ITEMS}
                    max={MAX_COMPARED_ITEMS}
                    markOf={(index) => String(index + 1)}
                    nameOf={(number) => t('editor.item', { number })}
                    addLabel={t('editor.addItem')}
                    media={media}
                    create={() => ({})}
                    onChange={(changed) => onChange((round) => ({ ...round, items: changed }))}
                    fields={({ value, ...item }, change, name) => (
                        <UnitValueField
                            // Numbers and dates look different.
                            key={unitType.value}
                            label={t('higherLower.valueOf', { name })}
                            hidesLabel
                            placeholder={t('higherLower.value')}
                            unitType={unitType.value}
                            value={value}
                            onChange={(changed) =>
                                change(changed === null ? item : { ...item, value: changed })
                            }
                        />
                    )}
                    actions={
                        <>
                            <AddPictures
                                media={media}
                                disabled={isFull}
                                onAdd={(pictures) =>
                                    add(pictures.map(({ image, title }) => ({ image, text: title })))
                                }
                            />
                            <PasteItems
                                icon="upDown"
                                label={t('editor.pasteItems')}
                                hint={t('higherLower.pasteHint')}
                                example={t('higherLower.pasteExample')}
                                listLabel={t('editor.items')}
                                confirmLabel={t('editor.addItems')}
                                disabled={isFull}
                                onAdd={(rows) => add(rows.map((row) => toValueItem(row, unitType.value)))}
                            />
                            <ShuffleButton
                                count={items.value.length}
                                onShuffle={(mix) =>
                                    onChange((round) => ({ ...round, items: mix(round.items) }))
                                }
                            />
                        </>
                    }
                />
            )}
        </Card>
    );
}
