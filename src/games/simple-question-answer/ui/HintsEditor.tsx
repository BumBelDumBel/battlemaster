import type { ReactNode } from 'react';
import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import type { Item } from '@/domain/items.ts';
import { MAX_HINTS, MIN_HINTS, type HintsType } from '../logic/schema.ts';
import { BuzzAgainField } from './BuzzAgainField.tsx';
import { common } from '@/presentation/widgets/commonValue.ts';
import { ItemsEditor, MixedItems } from '@/presentation/widgets/ItemsEditor.tsx';
import { StepStartField } from './StepStartField.tsx';
import { useGameTexts } from './texts.ts';

interface HintsEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly HintsType[];
    onChange(change: (value: HintsType) => HintsType): void;
    media?: MediaImporter | undefined;
    /** The field for the answer. */
    children: ReactNode;
}

/** The answer, its hints, and what happens after a wrong answer. */
export function HintsEditor({ values, onChange, media, children }: HintsEditorProps) {
    const t = useGameTexts();
    const hints = common(values, (value) => value.hints);
    return (
        <>
            {children}
            {hints.isMixed ? (
                <MixedItems text={t('hints.different')} />
            ) : (
                <ItemsEditor<Item>
                    name="hints"
                    label={t('hints.title')}
                    items={hints.value}
                    min={MIN_HINTS}
                    max={MAX_HINTS}
                    markOf={(index) => String(index + 1)}
                    nameOf={(number) => t('hints.name', { number })}
                    addLabel={t('hints.add')}
                    media={media}
                    create={() => ({})}
                    onChange={(changed) => onChange((value) => ({ ...value, hints: changed }))}
                />
            )}
            <StepStartField
                label={t('hints.start')}
                of="hints"
                {...common(values, ({ start }) => start)}
                onChange={(start) => onChange((value) => ({ ...value, start }))}
            />
            <BuzzAgainField
                {...common(values, (value) => value.buzzAgain)}
                onChange={(buzzAgain) => onChange((value) => ({ ...value, buzzAgain }))}
            />
        </>
    );
}
