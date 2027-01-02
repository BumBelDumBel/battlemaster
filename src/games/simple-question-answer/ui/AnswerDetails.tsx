import type { ReactNode } from 'react';
import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { ToggleTiles } from '@/presentation/widgets/Choices.tsx';
import type { AnswerTypeOf } from '../logic/schema.ts';
import type { AnswerTypeEditorProps } from './AnswerTypeChoice.tsx';
import { common } from '@/presentation/widgets/commonValue.ts';
import { EstimationEditor } from './EstimationEditor.tsx';
import { FieldEditor } from './FieldEditor.tsx';
import { HintsEditor } from './HintsEditor.tsx';
import { ImagePinEditor, type SpotAnswer } from './ImagePinEditor.tsx';
import { ListEditor } from './ListEditor.tsx';
import { MapEditor, type MapAnswer } from './MapEditor.tsx';
import { OrderEditor } from './OrderEditor.tsx';
import { OptionsEditor } from './OptionsEditor.tsx';
import { useGameTexts } from './texts.ts';
import { ToleranceEditor } from './ToleranceEditor.tsx';

interface AnswerDetailsProps extends AnswerTypeEditorProps {
    /** For places, which are chosen on the map with these settings. */
    mapAnswer?: MapAnswer;
    /** The same for spots on a picture. */
    spotAnswer?: SpotAnswer;
    /** The correct answers of a list. */
    entries?: readonly string[];
    /** Fills the steps of a tolerance. Missing if there is no answer that they could depend on. */
    onSuggestSteps?: (() => void) | undefined;
    /** For pictures that belong to the answer type. Without it, there are only texts. */
    media?: MediaImporter | undefined;
    /** The field for the answer. */
    children: ReactNode;
}

/** The answer, together with everything that belongs to the answer type. */
export function AnswerDetails({
    values,
    onChange,
    mapAnswer,
    spotAnswer,
    entries = [],
    onSuggestSteps,
    media,
    children,
}: AnswerDetailsProps) {
    const type = common(values, (value) => value.type);
    if (type.isMixed) return children;

    /** The editor of a type only knows this type. */
    const editorOf = <Type extends typeof type.value>(chosen: Type) => ({
        values: values.filter((value): value is AnswerTypeOf<Type> => value.type === chosen),
        onChange: (change: (value: AnswerTypeOf<Type>) => AnswerTypeOf<Type>) =>
            onChange((value) => (value.type === chosen ? change(value as AnswerTypeOf<Type>) : value)),
    });
    switch (type.value) {
        case 'estimation':
            return <EstimationEditor {...editorOf('estimation')}>{children}</EstimationEditor>;
        case 'map':
            return <MapEditor {...editorOf('map')} answer={mapAnswer} />;
        case 'imagePin':
            return <ImagePinEditor {...editorOf('imagePin')} answer={spotAnswer} media={media} />;
        case 'tolerance':
            return (
                <ToleranceEditor {...editorOf('tolerance')} onSuggest={onSuggestSteps}>
                    {children}
                </ToleranceEditor>
            );
        case 'hints':
            return (
                <HintsEditor {...editorOf('hints')} media={media}>
                    {children}
                </HintsEditor>
            );
        case 'order':
            return <OrderEditor {...editorOf('order')} media={media} />;
        case 'field':
            return <FieldEditor {...editorOf('field')} media={media} />;
        case 'nameMany':
            return (
                <ListEditor {...editorOf('nameMany')} entries={entries}>
                    {children}
                </ListEditor>
            );
        case 'multipleChoice':
            return <OptionsEditor {...editorOf('multipleChoice')} />;
        case 'buzzer':
            return (
                <>
                    {children}
                    <WrongAnswerRules {...editorOf('buzzer')} />
                </>
            );
        default:
            return children;
    }
}

interface WrongAnswerRulesProps {
    values: readonly AnswerTypeOf<'buzzer'>[];
    onChange(change: (value: AnswerTypeOf<'buzzer'>) => AnswerTypeOf<'buzzer'>): void;
}

function WrongAnswerRules({ values, onChange }: WrongAnswerRulesProps) {
    const t = useGameTexts();
    const openAgain = common(values, (value) => value.openAgain);
    const banned = common(values, (value) => value.bannedAfterWrong);
    const canBuzzAgain = openAgain.value || openAgain.isMixed;
    const current = !canBuzzAgain ? 'ends' : banned.value ? 'others' : 'everyone';
    return (
        <ToggleTiles
            label={t('editor.afterWrong')}
            hints={(['ends', 'others', 'everyone'] as const).map((key) => t(`editor.afterWrongHints.${key}`))}
            hint={openAgain.isMixed || banned.isMixed ? null : t(`editor.afterWrongHints.${current}`)}
            options={[
                {
                    label: t('editor.openAgain'),
                    icon: 'restart',
                    checked: openAgain.value,
                    isMixed: openAgain.isMixed,
                    onChange: (checked) => onChange((value) => ({ ...value, openAgain: checked })),
                },
                {
                    label: t('editor.bannedAfterWrong'),
                    icon: 'banned',
                    // Has no effect if nobody can buzz again.
                    disabled: !canBuzzAgain,
                    checked: canBuzzAgain && banned.value,
                    isMixed: canBuzzAgain && banned.isMixed,
                    onChange: (checked) => onChange((value) => ({ ...value, bannedAfterWrong: checked })),
                },
            ]}
        />
    );
}
