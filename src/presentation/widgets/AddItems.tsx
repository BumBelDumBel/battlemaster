import { useState } from 'react';
import { readRows, titleOf } from '@/domain/items.ts';
import type { MediaImporter } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { useMediaImport } from '../state/useMediaImport.ts';
import { Button } from './Button.tsx';
import { TextArea } from './Fields.tsx';
import type { IconName } from './Icon.tsx';
import { ImportMessages } from './ImportMessages.tsx';
import { Popup } from './Popup.tsx';

interface AddPicturesProps {
    media: MediaImporter;
    /** What the names of the files are used for. */
    hint?: string;
    disabled?: boolean;
    /** Called with the titles of the files, in the same order. */
    onAdd(pictures: { image: string; title: string }[]): void;
}

/** Creates one item for each file. */
export function AddPictures({ media, hint, disabled = false, onAdd }: AddPicturesProps) {
    const t = useTexts();
    const { results, isImporting, choose } = useMediaImport(media, 'image', (files, names) =>
        onAdd(files.map(({ path }, index) => ({ image: path, title: titleOf(names[index] ?? '') }))),
    );
    return (
        <>
            <Button
                icon="image"
                title={hint}
                disabled={isImporting || disabled}
                onClick={() => void choose(true)}
            >
                {isImporting ? t('common.loading') : t('items.addPictures')}
            </Button>
            <ImportMessages results={results} accepts="image" />
        </>
    );
}

interface PasteItemsProps {
    icon: IconName;
    /** Also the title of the popup. */
    label: string;
    /** What a line consists of. */
    hint: string;
    example: string;
    listLabel: string;
    confirmLabel: string;
    disabled?: boolean;
    /** One list of parts for each line. */
    onAdd(rows: string[][]): void;
}

/** A button that opens a popup for a list with one item per line. */
export function PasteItems({
    icon,
    label,
    hint,
    example,
    listLabel,
    confirmLabel,
    disabled = false,
    onAdd,
}: PasteItemsProps) {
    const t = useTexts();
    // Null if the popup is closed.
    const [text, setText] = useState<string | null>(null);
    const rows = readRows(text ?? '');
    const close = () => setText(null);
    const submit = () => {
        if (rows.length === 0) return;
        onAdd(rows);
        close();
    };
    return (
        <>
            <Button icon="plus" disabled={disabled} onClick={() => setText('')}>
                {label}
            </Button>
            {text !== null && (
                <Popup
                    icon={icon}
                    title={label}
                    onCancel={close}
                    onSubmit={submit}
                    actions={
                        <>
                            <Button onClick={close}>{t('common.cancel')}</Button>
                            <Button type="submit" look="primary" disabled={rows.length === 0}>
                                {confirmLabel}
                            </Button>
                        </>
                    }
                >
                    <TextArea
                        label={listLabel}
                        hint={hint}
                        placeholder={example}
                        autoFocus
                        rows={8}
                        value={text}
                        onChange={setText}
                    />
                </Popup>
            )}
        </>
    );
}
