import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { AddPictures, PasteItems } from '@/presentation/widgets/AddItems.tsx';
import { Card } from '@/presentation/widgets/Card.tsx';
import { ToggleChip } from '@/presentation/widgets/Choices.tsx';
import { common } from '@/presentation/widgets/commonValue.ts';
import { TextArea } from '@/presentation/widgets/Fields.tsx';
import { ItemsEditor, MixedItems } from '@/presentation/widgets/ItemsEditor.tsx';
import { addLiarItems, toLiarItem } from '../logic/editing.ts';
import { MAX_LIAR_ITEMS, MIN_LIAR_ITEMS, type LiarItem, type LiarRound } from '../logic/schema.ts';
import { useGameTexts } from './texts.ts';

interface LiarEditorProps {
    /** More than one if several rounds are edited together. */
    rounds: readonly LiarRound[];
    onChange(change: (round: LiarRound) => LiarRound): void;
    media: MediaImporter;
}

export function LiarEditor({ rounds, onChange, media }: LiarEditorProps) {
    const t = useGameTexts();
    const items = common(rounds, (round) => round.items);
    const add = (added: LiarItem[]) =>
        onChange((round) => ({ ...round, items: addLiarItems(round.items, added) }));
    const isFull = items.value.length >= MAX_LIAR_ITEMS;
    return (
        <Card icon="mask" title={t('liar.card')}>
            <TextArea
                name="statement"
                label={t('liar.statement')}
                placeholder={t('liar.statementExample')}
                {...common(rounds, ({ statement }) => statement)}
                onChange={(statement) => onChange((round) => ({ ...round, statement }))}
            />
            {items.isMixed ? (
                <MixedItems text={t('editor.differentItems')} />
            ) : (
                <ItemsEditor<LiarItem>
                    name="items"
                    label={t('editor.items')}
                    hint={t('liar.itemsHint')}
                    items={items.value}
                    min={MIN_LIAR_ITEMS}
                    max={MAX_LIAR_ITEMS}
                    markOf={(index) => String(index + 1)}
                    nameOf={(number) => t('editor.item', { number })}
                    addLabel={t('editor.addItem')}
                    media={media}
                    create={() => ({})}
                    onChange={(changed) => onChange((round) => ({ ...round, items: changed }))}
                    fields={({ liar, ...item }, change, name) => (
                        <ToggleChip
                            label={t('liar.markAs', { name })}
                            text={t('liar.liar')}
                            checked={liar === true}
                            onChange={(checked) => change(checked ? { ...item, liar: true } : item)}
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
                                icon="mask"
                                label={t('editor.pasteItems')}
                                hint={t('liar.pasteHint')}
                                example={t('liar.pasteExample')}
                                listLabel={t('editor.items')}
                                confirmLabel={t('editor.addItems')}
                                disabled={isFull}
                                onAdd={(rows) => add(rows.map(toLiarItem))}
                            />
                        </>
                    }
                />
            )}
        </Card>
    );
}
