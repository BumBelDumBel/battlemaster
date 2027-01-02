import { Card } from '@/presentation/widgets/Card.tsx';
import { Switch } from '@/presentation/widgets/Choices.tsx';
import { common } from '@/presentation/widgets/commonValue.ts';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import { PasteItems } from '@/presentation/widgets/AddItems.tsx';
import { ItemsEditor, MixedItems } from '@/presentation/widgets/ItemsEditor.tsx';
import { addEntries, toEntry } from '../logic/editing.ts';
import { MAX_ENTRIES, MIN_ENTRIES, type Entry, type ListRound } from '../logic/schema.ts';
import { useGameTexts } from './texts.ts';

interface ListEditorProps {
    /** More than one if several rounds are edited together. */
    rounds: readonly ListRound[];
    onChange(change: (round: ListRound) => ListRound): void;
}

export function ListEditor({ rounds, onChange }: ListEditorProps) {
    const t = useGameTexts();
    const entries = common(rounds, (round) => round.entries);
    const numbered = common(rounds, (round) => round.numbered);
    const change = (changed: Entry[]) => onChange((round) => ({ ...round, entries: changed }));
    return (
        <Card icon="list" title={t('list.card')}>
            <Switch
                label={t('list.numbered')}
                hints={{ on: t('list.numberedOn'), off: t('list.numberedOff') }}
                checked={numbered.value}
                isMixed={numbered.isMixed}
                onChange={(checked) => onChange((round) => ({ ...round, numbered: checked }))}
            />
            {entries.isMixed ? (
                <MixedItems text={t('list.different')} />
            ) : (
                <ItemsEditor<Partial<Entry>>
                    name="entries"
                    label={t('list.entries')}
                    hint={t('list.entriesHint')}
                    items={entries.value}
                    min={MIN_ENTRIES}
                    max={MAX_ENTRIES}
                    markOf={(index) => String(index + 1)}
                    nameOf={(number) => t('list.entry', { number })}
                    addLabel={t('list.add')}
                    create={() => ({ text: '' })}
                    // Empty fields are left out by the editor.
                    onChange={(changed) =>
                        change(changed.map((entry) => ({ ...entry, text: entry.text ?? '' })))
                    }
                    fields={({ detail, ...entry }, changeEntry, name) => (
                        <TextField
                            label={t('list.detailOf', { name })}
                            hidesLabel
                            placeholder={t('list.detailExample')}
                            value={detail ?? ''}
                            onChange={(text) => changeEntry(text === '' ? entry : { ...entry, detail: text })}
                        />
                    )}
                    actions={
                        <PasteItems
                            icon="list"
                            label={t('list.paste')}
                            hint={t('list.pasteHint')}
                            example={t('list.pasteExample')}
                            listLabel={t('list.entries')}
                            confirmLabel={t('list.pasteConfirm')}
                            disabled={entries.value.length >= MAX_ENTRIES}
                            onAdd={(rows) => change(addEntries(entries.value, rows.map(toEntry)))}
                        />
                    }
                />
            )}
        </Card>
    );
}
