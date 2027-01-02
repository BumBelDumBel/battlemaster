import { useState } from 'react';
import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { useMediaImport } from '@/presentation/state/useMediaImport.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { ChoiceField, Switch } from '@/presentation/widgets/Choices.tsx';
import { TextArea, TextField } from '@/presentation/widgets/Fields.tsx';
import { ImportMessages } from '@/presentation/widgets/ImportMessages.tsx';
import { Popup } from '@/presentation/widgets/Popup.tsx';
import { addCells, readCells, titleOf } from '../logic/editing.ts';
import {
    MAX_CELLS,
    MAX_COLUMNS,
    MIN_CELLS,
    MIN_COLUMNS,
    type AnswerMedia,
    type FieldCell,
    type FieldType,
} from '../logic/schema.ts';
import { common } from './common.ts';
import editorStyles from './Editor.module.css';
import { FieldGrid } from './FieldBoard.tsx';
import styles from './FieldBoard.module.css';
import { ItemsEditor, MixedItems } from './ItemsEditor.tsx';
import { MediaList } from './MediaList.tsx';
import { useGameTexts } from './texts.ts';

interface FieldEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly FieldType[];
    onChange(change: (value: FieldType) => FieldType): void;
    media?: MediaImporter | undefined;
}

const COLUMNS = Array.from({ length: MAX_COLUMNS - MIN_COLUMNS + 1 }, (_, index) => MIN_COLUMNS + index);

/** The cells with their solutions, and how many of them are next to each other. */
export function FieldEditor({ values, onChange, media }: FieldEditorProps) {
    const t = useGameTexts();
    const columns = common(values, (value) => value.columns);
    const cells = common(values, (value) => value.cells);
    const [isPasting, setIsPasting] = useState(false);
    // The editors of the media belong to a position, so they have to start again if cells are moved.
    const [moves, setMoves] = useState(0);

    const setCells = (changed: FieldCell[]) => onChange((value) => ({ ...value, cells: changed }));
    const add = (added: readonly FieldCell[]) => {
        setMoves(moves + 1);
        onChange((value) => ({ ...value, cells: addCells(value.cells, added) }));
    };
    return (
        <>
            <ChoiceField
                name="columns"
                label={t('field.columns')}
                value={columns.isMixed ? null : String(columns.value)}
                isMixed={columns.isMixed}
                options={COLUMNS.map((count) => ({ value: String(count), label: String(count) }))}
                onChange={(count) => onChange((value) => ({ ...value, columns: Number(count) }))}
            />
            {cells.isMixed ? (
                <MixedItems text={t('field.different')} />
            ) : (
                <ItemsEditor<FieldCell>
                    name="cells"
                    label={t('field.cells')}
                    hint={t('field.cellsHint')}
                    items={cells.value}
                    min={MIN_CELLS}
                    max={MAX_CELLS}
                    markOf={(index) => String(index + 1)}
                    nameOf={(number) => t('field.cell', { number })}
                    addLabel={t('field.add')}
                    media={media}
                    create={() => ({ answer: '' })}
                    onChange={(changed) => {
                        const different = changed.filter((cell, index) => cell !== cells.value[index]).length;
                        if (different > 1 || changed.length < cells.value.length) setMoves(moves + 1);
                        setCells(changed);
                    }}
                    fields={(cell, change, name) => (
                        <TextField
                            label={t('field.solutionOf', { name })}
                            hidesLabel
                            placeholder={t('field.solution')}
                            value={cell.answer}
                            onChange={(answer) => change({ ...cell, answer })}
                        />
                    )}
                    details={
                        media &&
                        ((cell, change, name) => (
                            <CellMediaEditor
                                key={moves}
                                name={name}
                                parts={cell.answerMedia ?? []}
                                media={media}
                                onChange={(parts) => {
                                    const { answerMedia: _old, ...rest } = cell;
                                    change(parts.length > 0 ? { ...rest, answerMedia: parts } : rest);
                                }}
                            />
                        ))
                    }
                    actions={
                        <>
                            {media && <AddPictures media={media} onAdd={add} />}
                            <Button icon="plus" onClick={() => setIsPasting(true)}>
                                {t('field.paste')}
                            </Button>
                        </>
                    }
                />
            )}
            {media && !cells.isMixed && !columns.isMixed && (
                <div>
                    <p className={editorStyles.answerMediaTitle}>{t('field.preview')}</p>
                    <div className={styles.preview}>
                        <FieldGrid answerType={{ cells: cells.value, columns: columns.value }} assets={media}>
                            {() => <span className={styles.fakeField} />}
                        </FieldGrid>
                    </div>
                </div>
            )}
            {isPasting && (
                <PastePopup
                    onCancel={() => setIsPasting(false)}
                    onAdd={(added) => {
                        add(added);
                        setIsPasting(false);
                    }}
                />
            )}
        </>
    );
}

interface AddPicturesProps {
    media: MediaImporter;
    onAdd(cells: FieldCell[]): void;
}

/** One cell for each file. */
function AddPictures({ media, onAdd }: AddPicturesProps) {
    const t = useGameTexts();
    const { results, isImporting, choose } = useMediaImport(media, 'image', (files, names) =>
        onAdd(files.map(({ path }, index) => ({ image: path, answer: titleOf(names[index] ?? '') }))),
    );
    return (
        <>
            <Button
                icon="image"
                title={t('field.addPicturesHint')}
                disabled={isImporting}
                onClick={() => void choose(true)}
            >
                {isImporting ? t('editor.importing') : t('field.addPictures')}
            </Button>
            <ImportMessages results={results} accepts="image" />
        </>
    );
}

interface PastePopupProps {
    onAdd(cells: FieldCell[]): void;
    onCancel(): void;
}

function PastePopup({ onAdd, onCancel }: PastePopupProps) {
    const t = useGameTexts();
    const [text, setText] = useState('');
    const cells = readCells(text);
    return (
        <Popup
            icon="field"
            title={t('field.paste')}
            onCancel={onCancel}
            onSubmit={() => cells.length > 0 && onAdd(cells)}
            actions={
                <>
                    <Button onClick={onCancel}>{t('field.cancel')}</Button>
                    <Button type="submit" look="primary" disabled={cells.length === 0}>
                        {t('field.pasteConfirm')}
                    </Button>
                </>
            }
        >
            <TextArea
                label={t('field.pasteLabel')}
                hint={t('field.pasteText')}
                placeholder={t('field.pasteExample')}
                autoFocus
                rows={8}
                value={text}
                onChange={setText}
            />
        </Popup>
    );
}

interface CellMediaEditorProps {
    name: string;
    parts: readonly AnswerMedia[];
    media: MediaImporter;
    onChange(parts: AnswerMedia[]): void;
}

/** Like the media of a whole answer, but for a single cell. */
function CellMediaEditor({ name, parts, media, onChange }: CellMediaEditorProps) {
    const t = useGameTexts();
    return (
        <MediaList<AnswerMedia>
            label={t('field.media', { name })}
            addLabel={t('field.addMedia')}
            removeLabel={t('field.removeMedia')}
            lists={[parts]}
            onChange={(change) => onChange(change(parts))}
            media={media}
            toPart={({ kind, path }) => ({ type: kind, value: path })}
            settings={(part, change) =>
                part.type !== 'image' && (
                    <Switch
                        label={t('editor.startsWithSolution')}
                        checked={part.autoStart ?? false}
                        onChange={(autoStart) => change({ ...part, autoStart })}
                    />
                )
            }
        >
            {(list) => list}
        </MediaList>
    );
}
