import { useState } from 'react';
import type { NamedFile } from '@/application/ports/files.ts';
import { formatNumber } from '@/domain/numbers/numberFormat.ts';
import type { RoundsFromMediaProps } from '@/presentation/gameModules/gameUi.ts';
import { importAll, type ImportResult } from '@/presentation/state/useMediaImport.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { Card } from '@/presentation/widgets/Card.tsx';
import { TextArea, TextField } from '@/presentation/widgets/Fields.tsx';
import { ImportMessages } from '@/presentation/widgets/ImportMessages.tsx';
import { Popup } from '@/presentation/widgets/Popup.tsx';
import { createRoundFromMedia, TITLE_PLACEHOLDER, type RoundTemplate } from '../logic/editing.ts';
import { answerKindOf, type AnswerKind, type AnswerType, type Game, type Round } from '../logic/schema.ts';
import { AnswerSettings } from './AnswerSettings.tsx';
import { AnswerTypeChoice } from './AnswerTypeChoice.tsx';
import { QuantityEditor } from './EstimationEditor.tsx';
import { OptionsEditor } from './OptionsEditor.tsx';
import { useGameTexts } from './texts.ts';

const byName = new Intl.Collator(undefined, { numeric: true });

type Step =
    { type: 'closed' } | { type: 'template'; files: NamedFile[] } | { type: 'done'; results: ImportResult[] };

/** Creates a round for each chosen file. */
export function RoundsFromMedia({ game, media, onCreate }: RoundsFromMediaProps<Game, Round>) {
    const t = useGameTexts();
    const [step, setStep] = useState<Step>({ type: 'closed' });
    const close = () => setStep({ type: 'closed' });

    const choose = async () => {
        const files = await media.choose('media', true);
        if (files.length === 0) return;
        setStep({ type: 'template', files: files.toSorted((a, b) => byName.compare(a.name, b.name)) });
    };

    const create = async (files: readonly NamedFile[], template: RoundTemplate) => {
        const results = await importAll(media, 'media', files);
        const rounds = results.flatMap(({ name, outcome }) =>
            outcome.type === 'imported'
                ? [createRoundFromMedia(template, name, { type: outcome.kind, value: outcome.path })]
                : [],
        );
        if (rounds.length > 0) onCreate(rounds);
        const needsAttention = results.some(({ outcome }) => outcome.type !== 'imported' || outcome.isLarge);
        setStep(needsAttention ? { type: 'done', results } : { type: 'closed' });
    };

    return (
        <Card icon="image" title={t('fromMedia.card')} hint={t('fromMedia.cardHint')}>
            <div>
                <Button icon="plus" onClick={() => void choose()}>
                    {t('fromMedia.open')}
                </Button>
            </div>
            {step.type === 'template' && (
                <TemplatePopup
                    game={game}
                    count={step.files.length}
                    onCreate={(template) => create(step.files, template)}
                    onCancel={close}
                />
            )}
            {step.type === 'done' && (
                <Popup
                    title={t('fromMedia.doneTitle')}
                    onCancel={close}
                    onSubmit={close}
                    actions={
                        <Button type="submit" look="primary">
                            {t('fromMedia.close')}
                        </Button>
                    }
                >
                    <p>
                        {t('fromMedia.done', {
                            count: step.results.filter(({ outcome }) => outcome.type === 'imported').length,
                            total: step.results.length,
                        })}
                    </p>
                    <ImportMessages results={step.results} accepts="media" />
                </Popup>
            )}
        </Card>
    );
}

interface TemplatePopupProps {
    game: Game;
    count: number;
    onCreate(template: RoundTemplate): Promise<void>;
    onCancel(): void;
}

function TemplatePopup({ game, count, onCreate, onCancel }: TemplatePopupProps) {
    const t = useGameTexts();
    const [isCreating, setIsCreating] = useState(false);
    const [template, setTemplate] = useState<RoundTemplate>(() => {
        const { question = '', answer = '', answerHint = '', answerType } = game.defaults;
        return {
            shortName: TITLE_PLACEHOLDER,
            question,
            answer:
                typeof answer === 'number'
                    ? formatNumber(answer)
                    : Array.isArray(answer)
                      ? answer.join('\n')
                      : answer,
            answerHint,
            answerType,
        };
    });
    const change = (changes: Partial<RoundTemplate>) => setTemplate({ ...template, ...changes });
    const placeholder = { placeholder: TITLE_PLACEHOLDER };
    const { answerType } = template;
    const changeType = (changed: (value: AnswerType) => AnswerType) =>
        change({ answerType: changed(answerType) });
    const answerField = (
        <TemplateAnswer
            kind={answerKindOf(answerType)}
            value={template.answer}
            onChange={(answer) => change({ answer })}
        />
    );

    const submit = () => {
        if (isCreating) return;
        setIsCreating(true);
        void onCreate(template);
    };

    return (
        <Popup
            title={t('fromMedia.title', { count })}
            onCancel={isCreating ? undefined : onCancel}
            onSubmit={submit}
            actions={
                <>
                    <Button disabled={isCreating} onClick={onCancel}>
                        {t('fromMedia.cancel')}
                    </Button>
                    <Button type="submit" look="primary" disabled={isCreating}>
                        {isCreating ? t('editor.importing') : t('fromMedia.create', { count })}
                    </Button>
                </>
            }
        >
            <p>{t('fromMedia.explain', placeholder)}</p>
            <TextField
                label={t('editor.shortName')}
                hint={t('editor.shortNameHint')}
                value={template.shortName}
                onChange={(shortName) => change({ shortName })}
            />
            <TextArea
                label={t('editor.question')}
                value={template.question}
                onChange={(question) => change({ question })}
            />
            <AnswerTypeChoice values={[answerType]} onChange={changeType} />
            {answerType.type === 'estimation' ? (
                <QuantityEditor
                    values={[answerType]}
                    onChange={(changeEstimation) => change({ answerType: changeEstimation(answerType) })}
                >
                    {answerField}
                </QuantityEditor>
            ) : (
                answerField
            )}
            {answerType.type === 'multipleChoice' && (
                <OptionsEditor
                    values={[answerType]}
                    onChange={(changeOptions) => change({ answerType: changeOptions(answerType) })}
                />
            )}
            <TextArea
                label={t('editor.answerHint')}
                placeholder={t('editor.answerHintHint')}
                value={template.answerHint}
                onChange={(answerHint) => change({ answerHint })}
            />
            <AnswerSettings game={game} values={[answerType]} onChange={changeType} />
        </Popup>
    );
}

interface TemplateAnswerProps {
    kind: AnswerKind;
    value: string;
    onChange(value: string): void;
}

/** Always a text, so that it can contain the placeholder. */
function TemplateAnswer({ kind, value, onChange }: TemplateAnswerProps) {
    const t = useGameTexts();
    if (kind === 'none') return null;
    if (kind === 'list') {
        return (
            <TextArea
                label={t('editor.answerList')}
                hint={t('editor.answerListHint')}
                value={value}
                onChange={onChange}
            />
        );
    }
    const hint = kind === 'text' ? undefined : t(`fromMedia.${kind}Hint`, { placeholder: TITLE_PLACEHOLDER });
    return <TextField label={t('editor.answer')} hint={hint} value={value} onChange={onChange} />;
}
