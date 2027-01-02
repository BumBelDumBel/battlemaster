import { ChoiceField } from '@/presentation/widgets/Choices.tsx';
import { ColorField } from '@/presentation/widgets/ColorField.tsx';
import { DateField, TextArea, TextField } from '@/presentation/widgets/Fields.tsx';
import { NumberField } from '@/presentation/widgets/NumberField.tsx';
import type { AnswerKind, Solution } from '../logic/schema.ts';
import { useGameTexts } from './texts.ts';

interface AnswerFieldProps {
    kind: AnswerKind;
    /** Undefined if there is none yet. */
    value: Solution | undefined;
    isMixed: boolean;
    /** Only for numbers. */
    maxDecimals: number;
    /** Years are written without grouping. */
    isGrouped: boolean;
    /** Only for a list. */
    listHint?: string | undefined;
    /** Null removes the answer. */
    onChange(value: Solution | null): void;
}

/** The solution, in whatever way it is written for the answer type. */
export function AnswerField(props: AnswerFieldProps) {
    const { kind, value, isMixed, maxDecimals, isGrouped, listHint, onChange } = props;
    const t = useGameTexts();
    const common = { name: 'answer', label: t('editor.answer'), isMixed };
    const text = typeof value === 'string' ? value : null;
    switch (kind) {
        // Has its own editor.
        case 'map':
        case 'spot':
        case 'none':
            return null;
        case 'number':
            return (
                <NumberField
                    {...common}
                    value={typeof value === 'number' ? value : null}
                    maxDecimals={maxDecimals}
                    isGrouped={isGrouped}
                    onChange={onChange}
                />
            );
        case 'date':
            return <DateField {...common} value={text} onChange={onChange} />;
        case 'color':
            return <ColorField {...common} value={text} onChange={onChange} />;
        case 'yesNo':
            return (
                <ChoiceField
                    {...common}
                    value={text}
                    options={[
                        {
                            value: 'yes',
                            label: t('answers.yes'),
                            icon: 'check',
                            color: 'var(--bm-color-correct)',
                        },
                        {
                            value: 'no',
                            label: t('answers.no'),
                            icon: 'close',
                            color: 'var(--bm-color-wrong)',
                        },
                    ]}
                    onChange={onChange}
                />
            );
        case 'list':
            return (
                <TextArea
                    {...common}
                    label={t('editor.answerList')}
                    hint={listHint ?? t('editor.answerListHint')}
                    value={Array.isArray(value) ? value.join('\n') : ''}
                    // Empty lines are kept while typing, and ignored when playing.
                    onChange={(changed) => onChange(changed === '' ? null : changed.split('\n'))}
                />
            );
        case 'text':
            return (
                <TextField
                    {...common}
                    value={text ?? ''}
                    onChange={(changed) => onChange(changed === '' ? null : changed)}
                />
            );
    }
}
