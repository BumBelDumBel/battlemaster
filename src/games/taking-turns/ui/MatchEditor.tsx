import type { Item } from '@/domain/items.ts';
import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { AddPictures, PasteItems } from '@/presentation/widgets/AddItems.tsx';
import { Card, FieldRow } from '@/presentation/widgets/Card.tsx';
import { common } from '@/presentation/widgets/commonValue.ts';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import { ItemPicture } from '@/presentation/widgets/ItemPicture.tsx';
import { ItemsEditor, MixedItems } from '@/presentation/widgets/ItemsEditor.tsx';
import { addPairs, toPair } from '../logic/editing.ts';
import { MAX_BAITS, MAX_PAIRS, MIN_PAIRS, type MatchRound, type Pair } from '../logic/schema.ts';
import { useGameTexts } from './texts.ts';

interface MatchEditorProps {
    /** More than one if several rounds are edited together. */
    rounds: readonly MatchRound[];
    onChange(change: (round: MatchRound) => MatchRound): void;
    media: MediaImporter;
}

export function MatchEditor(props: MatchEditorProps) {
    const { rounds, onChange } = props;
    const t = useGameTexts();
    const labelField = (key: 'categoryLabel' | 'valueLabel') => (
        <TextField
            label={t(`match.${key}`)}
            placeholder={t(`match.${key}Example`)}
            {...common(rounds, (round) => round[key] ?? '')}
            onChange={(text) =>
                onChange(({ [key]: _old, ...rest }) => (text === '' ? rest : { ...rest, [key]: text }))
            }
        />
    );
    return (
        <>
            <Card icon="match" title={t('match.card')}>
                <FieldRow>
                    {labelField('categoryLabel')}
                    {labelField('valueLabel')}
                </FieldRow>
                <PairsPart {...props} />
            </Card>
            <Card icon="close" title={t('match.baitsCard')} hint={t('match.baitsHint')}>
                <BaitsPart {...props} side="categoryBaits" />
                <BaitsPart {...props} side="valueBaits" />
            </Card>
        </>
    );
}

/** The category is edited like a normal item, and the value next to it. */
type PairItem = Item & { value: Item };

function PairsPart({ rounds, onChange, media }: MatchEditorProps) {
    const t = useGameTexts();
    const pairs = common(rounds, (round) => round.pairs);
    if (pairs.isMixed) return <MixedItems text={t('match.different')} />;

    const change = (changed: Pair[]) => onChange((round) => ({ ...round, pairs: changed }));
    const isFull = pairs.value.length >= MAX_PAIRS;
    return (
        <ItemsEditor<PairItem>
            name="pairs"
            label={t('match.pairs')}
            hint={t('match.pairsHint')}
            placeholder={t('match.category')}
            items={pairs.value.map(({ category, value }) => ({ ...category, value }))}
            min={MIN_PAIRS}
            max={MAX_PAIRS}
            markOf={(index) => String(index + 1)}
            nameOf={(number) => t('match.pair', { number })}
            addLabel={t('match.add')}
            media={media}
            create={() => ({ value: {} })}
            onChange={(items) => change(items.map(({ value, ...category }) => ({ category, value })))}
            fields={({ value, ...category }, changePair, pairName) => {
                const name = t('match.valueOf', { name: pairName });
                const { text, image, ...rest } = value;
                return (
                    <>
                        <ItemPicture
                            label={t('match.pictureOf', { name })}
                            path={image}
                            media={media}
                            onChange={(path) =>
                                changePair({
                                    ...category,
                                    value: {
                                        ...rest,
                                        ...(text !== undefined && { text }),
                                        ...(path !== null && { image: path }),
                                    },
                                })
                            }
                        />
                        <TextField
                            label={name}
                            hidesLabel
                            placeholder={t('match.value')}
                            value={text ?? ''}
                            onChange={(changed) =>
                                changePair({
                                    ...category,
                                    value: {
                                        ...rest,
                                        ...(changed !== '' && { text: changed }),
                                        ...(image !== undefined && { image }),
                                    },
                                })
                            }
                        />
                    </>
                );
            }}
            actions={
                <>
                    <AddPictures
                        media={media}
                        hint={t('match.picturesHint')}
                        disabled={isFull}
                        onAdd={(pictures) =>
                            change(
                                addPairs(
                                    pairs.value,
                                    pictures.map(({ image, title }) => ({
                                        category: { image },
                                        value: { text: title },
                                    })),
                                ),
                            )
                        }
                    />
                    <PasteItems
                        icon="match"
                        label={t('match.paste')}
                        hint={t('match.pasteHint')}
                        example={t('match.pasteExample')}
                        listLabel={t('match.pairs')}
                        confirmLabel={t('match.pasteConfirm')}
                        disabled={isFull}
                        onAdd={(rows) => change(addPairs(pairs.value, rows.map(toPair)))}
                    />
                </>
            }
        />
    );
}

function BaitsPart({
    rounds,
    onChange,
    media,
    side,
}: MatchEditorProps & { side: 'categoryBaits' | 'valueBaits' }) {
    const t = useGameTexts();
    const baits = common(rounds, (round) => round[side]);
    if (baits.isMixed) return <MixedItems text={t('match.differentBaits')} />;
    return (
        <ItemsEditor
            name={side}
            label={t(`match.${side}`)}
            hint={t(`match.${side}`)}
            items={baits.value}
            min={0}
            max={MAX_BAITS}
            markOf={(index) => String(index + 1)}
            nameOf={(number) => t(`match.${side}Name`, { number })}
            addLabel={t('match.addBait')}
            media={media}
            create={(): Item => ({})}
            onChange={(items) => onChange((round) => ({ ...round, [side]: items }))}
        />
    );
}
