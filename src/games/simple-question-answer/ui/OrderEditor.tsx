import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { FieldRow } from '@/presentation/widgets/Card.tsx';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import { MAX_ITEMS, MIN_ITEMS, type OrderItem, type OrderType } from '../logic/schema.ts';
import { common } from '@/presentation/widgets/commonValue.ts';
import { ItemsEditor, MixedItems } from '@/presentation/widgets/ItemsEditor.tsx';
import { useGameTexts } from './texts.ts';

interface OrderEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly OrderType[];
    onChange(change: (value: OrderType) => OrderType): void;
    media?: MediaImporter | undefined;
}

/** The items in their correct order, and what its ends mean. */
export function OrderEditor({ values, onChange, media }: OrderEditorProps) {
    const t = useGameTexts();
    const items = common(values, (value) => value.items);
    const endField = (key: 'startLabel' | 'endLabel') => (
        <TextField
            label={t(`order.${key}`)}
            placeholder={t(`order.${key}Example`)}
            {...common(values, (value) => value[key] ?? '')}
            onChange={(text) =>
                onChange(({ [key]: _old, ...rest }) => (text === '' ? rest : { ...rest, [key]: text }))
            }
        />
    );
    return (
        <>
            {items.isMixed ? (
                <MixedItems text={t('order.different')} />
            ) : (
                <ItemsEditor<OrderItem>
                    name="items"
                    label={t('order.items')}
                    hint={t('order.itemsHint')}
                    items={items.value}
                    min={MIN_ITEMS}
                    max={MAX_ITEMS}
                    markOf={(index) => String(index + 1)}
                    nameOf={(number) => t('order.name', { number })}
                    addLabel={t('order.add')}
                    media={media}
                    create={() => ({})}
                    onChange={(changed) => onChange((value) => ({ ...value, items: changed }))}
                    fields={({ detail, ...item }, change, name) => (
                        <TextField
                            label={t('order.detailOf', { name })}
                            hidesLabel
                            placeholder={t('order.detailExample')}
                            value={detail ?? ''}
                            onChange={(text) => change(text === '' ? item : { ...item, detail: text })}
                        />
                    )}
                />
            )}
            <FieldRow>
                {endField('startLabel')}
                {endField('endLabel')}
            </FieldRow>
        </>
    );
}
