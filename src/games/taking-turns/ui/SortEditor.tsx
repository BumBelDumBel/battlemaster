import { toValueItem } from '@/domain/numbers/valueItems.ts';
import type { Item } from '@/domain/items.ts';
import { UNIT_TYPES } from '@/domain/numbers/units.ts';
import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { AddPictures, PasteItems } from '@/presentation/widgets/AddItems.tsx';
import { Button, IconButton } from '@/presentation/widgets/Button.tsx';
import { Card, FieldRow } from '@/presentation/widgets/Card.tsx';
import { ChoiceField, Switch } from '@/presentation/widgets/Choices.tsx';
import { common } from '@/presentation/widgets/commonValue.ts';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import { ItemsEditor, MixedItems } from '@/presentation/widgets/ItemsEditor.tsx';
import { UnitFields } from '@/presentation/widgets/UnitFields.tsx';
import { UnitValueField } from '@/presentation/widgets/UnitValueField.tsx';
import { addSortItems, changeSortItems, changeUnitType, middleItem } from '../logic/editing.ts';
import {
    DIRECTIONS,
    MAX_SORT_ITEMS,
    MAX_TIEBREAKER_ITEMS,
    MIN_SORT_ITEMS,
    RELEASES,
    type SortItem,
    type SortRound,
} from '../logic/schema.ts';
import styles from './Editor.module.css';
import { itemName } from '@/domain/items.ts';
import { useGameTexts } from './texts.ts';

interface SortEditorProps {
    /** More than one if several rounds are edited together. */
    rounds: readonly SortRound[];
    onChange(change: (round: SortRound) => SortRound): void;
    media: MediaImporter;
}

export function SortEditor(props: SortEditorProps) {
    const { rounds, onChange } = props;
    const t = useGameTexts();
    const unitType = common(rounds, (round) => round.unitType);
    const endField = (key: 'startLabel' | 'endLabel') => (
        <TextField
            label={t(`sort.${key}`)}
            placeholder={t(`sort.${key}Example`)}
            {...common(rounds, (round) => round[key] ?? '')}
            onChange={(text) =>
                onChange(({ [key]: _old, ...rest }) => (text === '' ? rest : { ...rest, [key]: text }))
            }
        />
    );
    return (
        <>
            <Card icon="order" title={t('sort.card')}>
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
                    <ChoiceField
                        label={t('sort.direction')}
                        {...common(rounds, (round) => round.direction)}
                        options={DIRECTIONS.map((value) => ({ value, label: t(`sort.directions.${value}`) }))}
                        onChange={(direction) => onChange((round) => ({ ...round, direction }))}
                    />
                    {endField('startLabel')}
                    {endField('endLabel')}
                </FieldRow>
                <ItemsPart {...props} />
            </Card>
            <Card icon="trophy" title={t('sort.tiebreaker')}>
                <TiebreakerPart {...props} />
            </Card>
        </>
    );
}

/** The field for the value of an item, next to its text. */
function useValueField({ unitType }: Pick<SortRound, 'unitType'>) {
    const t = useGameTexts();
    return function valueField({ value, ...item }: SortItem, change: (item: SortItem) => void, name: string) {
        return (
            <UnitValueField
                // Numbers and dates look different.
                key={unitType}
                label={t('sort.valueOf', { name })}
                hidesLabel
                placeholder={t('sort.value')}
                unitType={unitType}
                value={value}
                onChange={(changed) => change(changed === null ? item : { ...item, value: changed })}
            />
        );
    };
}

function ItemsPart({ rounds, onChange, media }: SortEditorProps) {
    const t = useGameTexts();
    const [round] = rounds;
    const valueField = useValueField(round ?? { unitType: 'number' });
    const items = common(rounds, (value) => [value.items, value.reference, value.unitType]);
    if (!round || items.isMixed) return <MixedItems text={t('sort.different')} />;

    const setReference = (reference: number) => onChange((value) => ({ ...value, reference }));
    const middle = middleItem(round);
    const isFull = round.items.length >= MAX_SORT_ITEMS;
    const pick = () => {
        const others = [...round.items.keys()].filter((index) => index !== round.reference);
        setReference(others[Math.floor(Math.random() * others.length)] ?? 0);
    };
    const hintForMiddle =
        middle === null || middle === round.reference
            ? t('sort.referenceHint')
            : t('sort.referenceSuggestion', {
                  name: itemName(round.items[middle] ?? {}) || t('sort.item', { number: middle + 1 }),
              });
    return (
        <ItemsEditor<SortItem>
            name="items"
            label={t('sort.items')}
            hint={hintForMiddle}
            items={round.items}
            min={MIN_SORT_ITEMS}
            max={MAX_SORT_ITEMS}
            markOf={(index) => String(index + 1)}
            nameOf={(number) => t('sort.item', { number })}
            addLabel={t('sort.add')}
            media={media}
            create={() => ({})}
            onChange={(changed) => onChange((value) => changeSortItems(value, changed))}
            fields={(item, change, name) => {
                const index = round.items.indexOf(item);
                const isReference = index === round.reference;
                return (
                    <>
                        {valueField(item, change, name)}
                        <IconButton
                            icon="star"
                            label={
                                isReference
                                    ? t('sort.isReference', { name })
                                    : t('sort.makeReference', { name })
                            }
                            className={styles.reference}
                            aria-pressed={isReference}
                            onClick={() => setReference(index)}
                        />
                    </>
                );
            }}
            actions={
                <>
                    <AddPictures
                        media={media}
                        disabled={isFull}
                        onAdd={(pictures) =>
                            onChange((value) =>
                                addSortItems(
                                    value,
                                    pictures.map(({ image, title }): Item => ({ image, text: title })),
                                ),
                            )
                        }
                    />
                    <PasteItems
                        icon="order"
                        label={t('sort.paste')}
                        hint={t('sort.pasteHint')}
                        example={t('sort.pasteExample')}
                        listLabel={t('sort.items')}
                        confirmLabel={t('sort.pasteConfirm')}
                        disabled={isFull}
                        onAdd={(rows) =>
                            onChange((value) =>
                                addSortItems(
                                    value,
                                    rows.map((row) => toValueItem(row, value.unitType)),
                                ),
                            )
                        }
                    />
                    <Button icon="shuffle" onClick={pick}>
                        {t('sort.randomReference')}
                    </Button>
                </>
            }
        />
    );
}

function TiebreakerPart({ rounds, onChange, media }: SortEditorProps) {
    const t = useGameTexts();
    const [round] = rounds;
    const valueField = useValueField(round ?? { unitType: 'number' });
    const isOn = common(rounds, ({ tiebreaker }) => tiebreaker !== undefined);
    const content = common(rounds, ({ tiebreaker, unitType }) => [tiebreaker, unitType]);
    const tiebreaker = round?.tiebreaker;
    const change = (changes: Partial<NonNullable<SortRound['tiebreaker']>>) =>
        onChange((value) =>
            value.tiebreaker ? { ...value, tiebreaker: { ...value.tiebreaker, ...changes } } : value,
        );
    return (
        <>
            <Switch
                label={t('sort.hasTiebreaker')}
                hint={t('sort.tiebreakerHint')}
                checked={isOn.value}
                isMixed={isOn.isMixed}
                onChange={(checked) =>
                    onChange(({ tiebreaker: old, ...rest }) =>
                        checked
                            ? { ...rest, tiebreaker: old ?? { release: 'oneByOne', items: [{}, {}, {}] } }
                            : rest,
                    )
                }
            />
            {content.isMixed && <MixedItems text={t('sort.different')} />}
            {!content.isMixed && tiebreaker && (
                <>
                    <ChoiceField
                        label={t('sort.release')}
                        value={tiebreaker.release}
                        options={RELEASES.map((value) => ({
                            value,
                            label: t(`sort.releases.${value}`),
                            hint: t(`sort.releaseHints.${value}`),
                        }))}
                        onChange={(release) => change({ release })}
                    />
                    <ItemsEditor<SortItem>
                        name="tiebreaker"
                        label={t('sort.tiebreaker')}
                        items={tiebreaker.items}
                        min={1}
                        max={MAX_TIEBREAKER_ITEMS}
                        markOf={(index) => String(index + 1)}
                        nameOf={(number) => t('sort.tiebreakerItem', { number })}
                        addLabel={t('sort.add')}
                        media={media}
                        create={() => ({})}
                        onChange={(items) => change({ items })}
                        fields={valueField}
                    />
                </>
            )}
        </>
    );
}
