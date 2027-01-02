import type { ReactNode } from 'react';
import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { Button, IconButton } from '@/presentation/widgets/Button.tsx';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import { ProblemArea } from '@/presentation/widgets/ProblemArea.tsx';
import { useDragOrder } from '@/presentation/widgets/useDragOrder.ts';
import type { Item } from '../logic/schema.ts';
import { ItemPicture } from './ItemPicture.tsx';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';

interface ItemsEditorProps<T extends Item> {
    /** The name of the field for problems. */
    name: string;
    label: string;
    /** Shown above the list. */
    hint?: string;
    items: readonly T[];
    min: number;
    max: number;
    /** Items have a letter or a number. */
    markOf(index: number): string;
    /** What an item is called, e.g. "Hint 3". Also for screen readers. */
    nameOf(mark: string): string;
    addLabel: string;
    /** Without it, items can only have texts. */
    media?: MediaImporter | undefined;
    create(): T;
    onChange(items: T[]): void;
    /** More fields of an item, in the same row. */
    fields?(item: T, change: (item: T) => void, name: string): ReactNode;
    /** Shown below an item. */
    details?(item: T, change: (item: T) => void, name: string): ReactNode;
    /** More buttons next to the one for adding an item. */
    actions?: ReactNode;
}

/** A list of texts and pictures, which can be reordered by dragging. */
export function ItemsEditor<T extends Item>({
    name,
    label,
    hint,
    items,
    min,
    max,
    markOf,
    nameOf,
    addLabel,
    media,
    create,
    onChange,
    fields,
    details,
    actions,
}: ItemsEditorProps<T>) {
    const t = useGameTexts();
    const count = items.length;
    const order = useDragOrder((from, to) => {
        const moved = items[from];
        if (moved) onChange(items.toSpliced(from, 1).toSpliced(to, 0, moved));
    }, count);
    return (
        <ProblemArea
            name={name}
            actions={
                <>
                    <Button
                        icon="plus"
                        disabled={count >= max}
                        onClick={() => onChange([...items, create()])}
                    >
                        {addLabel}
                    </Button>
                    {actions}
                </>
            }
        >
            {hint !== undefined && <p className={styles.addHint}>{hint}</p>}
            <ol className={styles.optionList} aria-label={label} {...order.listProps}>
                {items.map((item, index) => {
                    const itemName = nameOf(markOf(index));
                    const change = (changed: T) => onChange(items.with(index, changed));
                    return (
                        <li key={index} className={styles.item} {...order.itemProps(index)}>
                            <div className={styles.itemRow}>
                                <span
                                    className={styles.letter}
                                    aria-label={t('items.move', { name: itemName })}
                                    title={t('options.moveHint')}
                                    {...order.handleProps(index)}
                                >
                                    {markOf(index)}
                                </span>
                                {media && (
                                    <ItemPicture
                                        label={t('items.picture', { name: itemName })}
                                        path={item.image}
                                        media={media}
                                        onChange={(image) => {
                                            const { image: _old, ...rest } = item;
                                            change((image === null ? rest : { ...rest, image }) as T);
                                        }}
                                    />
                                )}
                                <TextField
                                    label={itemName}
                                    hidesLabel
                                    placeholder={t('items.text')}
                                    value={item.text ?? ''}
                                    onChange={(text) => {
                                        const { text: _old, ...rest } = item;
                                        change((text === '' ? rest : { ...rest, text }) as T);
                                    }}
                                />
                                {fields?.(item, change, itemName)}
                                <IconButton
                                    icon="delete"
                                    label={t('items.remove', { name: itemName })}
                                    disabled={count <= min}
                                    onClick={() => onChange(items.toSpliced(index, 1))}
                                />
                            </div>
                            {details?.(item, change, itemName)}
                        </li>
                    );
                })}
            </ol>
        </ProblemArea>
    );
}

/** Rounds that are edited together only share their items if all of them are the same. */
export function MixedItems({ text }: { text: string }) {
    const t = useGameTexts();
    return (
        <div className={styles.mixed}>
            <strong>{t('editor.differentMedia')}</strong>
            <p>{text}</p>
        </div>
    );
}
