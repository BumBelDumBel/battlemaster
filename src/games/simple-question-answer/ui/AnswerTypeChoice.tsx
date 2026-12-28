import { ChoiceField } from '@/presentation/widgets/Choices.tsx';
import { DEFAULT_ANSWER_TYPES } from '../logic/editing.ts';
import type { AnswerType } from '../logic/schema.ts';
import { ANSWER_TYPE_LOOK } from './answerTypeLook.ts';
import { common } from './common.ts';
import { useGameTexts } from './texts.ts';

export interface AnswerTypeEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly AnswerType[];
    /** The change applies to every value. */
    onChange(change: (value: AnswerType) => AnswerType): void;
}

/** The first decision, as everything else depends on it. */
export function AnswerTypeChoice({ values, onChange }: AnswerTypeEditorProps) {
    const t = useGameTexts();
    const types = Object.keys(DEFAULT_ANSWER_TYPES) as AnswerType['type'][];
    const { value, isMixed } = common(values, ({ type }) => type);
    return (
        <ChoiceField
            look="tiles"
            label={t('editor.answerType')}
            value={value}
            isMixed={isMixed}
            options={types.map((type) => ({
                value: type,
                label: t(`answerTypes.${type}`),
                hint: t(`answerTypeHints.${type}`),
                ...ANSWER_TYPE_LOOK[type],
            }))}
            // Rounds that already have this type keep their options.
            onChange={(chosen) =>
                onChange((current) => (current.type === chosen ? current : DEFAULT_ANSWER_TYPES[chosen]))
            }
        />
    );
}
