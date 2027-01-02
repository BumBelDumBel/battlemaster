import type { ReactNode } from 'react';
import { findDuplicate } from '@/domain/texts/matching.ts';
import { Switch } from '@/presentation/widgets/Choices.tsx';
import { Notice } from '@/presentation/widgets/Notice.tsx';
import type { NameManyType } from '../logic/schema.ts';
import { common } from '@/presentation/widgets/commonValue.ts';
import { useGameTexts } from './texts.ts';

interface ListEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly NameManyType[];
    onChange(change: (value: NameManyType) => NameManyType): void;
    entries: readonly string[];
    /** The field for the answers. */
    children: ReactNode;
}

/** The correct answers, and whether there are others. */
export function ListEditor({ values, onChange, entries, children }: ListEditorProps) {
    const t = useGameTexts();
    const isComplete = common(values, (value) => value.isComplete);
    const duplicate = findDuplicate(entries);
    return (
        <>
            {children}
            {/* In a long list, it would take a while to find it. */}
            {duplicate !== null && <Notice tone="error">{t('list.duplicate', { text: duplicate })}</Notice>}
            <Switch
                label={t('list.isComplete')}
                hints={{ on: t('list.isCompleteOn'), off: t('list.isCompleteOff') }}
                checked={isComplete.value}
                isMixed={isComplete.isMixed}
                onChange={(checked) => onChange((value) => ({ ...value, isComplete: checked }))}
            />
        </>
    );
}
