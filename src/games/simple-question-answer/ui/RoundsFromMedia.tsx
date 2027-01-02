import { useState } from 'react';
import type { RoundsFromMediaProps } from '@/presentation/gameModules/gameUi.ts';
import { pictureRatio } from '@/presentation/state/pictureRatio.ts';
import { useTexts } from '@/presentation/i18n/texts.ts';
import { TextArea, TextField } from '@/presentation/widgets/Fields.tsx';
import { RoundsFromFiles, TemplatePopup, type RoundFile } from '@/presentation/widgets/RoundsFromFiles.tsx';
import { createRoundFromMedia, TITLE_PLACEHOLDER, type RoundTemplate } from '../logic/editing.ts';
import { answerKindOf, type AnswerKind, type AnswerType, type Game, type Round } from '../logic/schema.ts';
import { AnswerDetails } from './AnswerDetails.tsx';
import { AnswerTypeChoice } from './AnswerTypeChoice.tsx';
import { InheritableSettings } from './SettingsFields.tsx';
import { formatValue } from './formatAnswer.ts';
import { useGameTexts } from './texts.ts';

/** Creates a round for each chosen file. */
export function RoundsFromMedia({ game, media, onCreate }: RoundsFromMediaProps<Game, Round>) {
    const create = async (files: readonly RoundFile[], template: RoundTemplate) => {
        const needsRatio = template.answerType.type === 'imagePin';
        const rounds: Round[] = [];
        for (const { name, file } of files) {
            const { kind, path } = file;
            const ratio = needsRatio && kind === 'image' ? await pictureRatio(media, path) : null;
            rounds.push(createRoundFromMedia(template, name, { type: kind, value: path }, ratio));
        }
        onCreate(rounds);
    };
    return (
        <RoundsFromFiles
            media={media}
            accepts="media"
            template={({ onCreate: createFrom, ...props }) => (
                <Template
                    game={game}
                    {...props}
                    onCreate={(template) => void createFrom((files) => create(files, template))}
                />
            )}
        />
    );
}

interface TemplateFieldsProps {
    game: Game;
    count: number;
    onCreate(template: RoundTemplate): void;
    onCancel(): void;
}

function Template({ game, count, onCreate, onCancel }: TemplateFieldsProps) {
    const t = useGameTexts();
    const appText = useTexts();
    const [template, setTemplate] = useState<RoundTemplate>(() => {
        const { question = '', answer = '', answerHint = '', answerType } = game.defaults;
        return {
            shortName: TITLE_PLACEHOLDER,
            question,
            answer:
                typeof answer === 'number'
                    ? formatValue(answer, answerType)
                    : Array.isArray(answer)
                      ? answer.join('\n')
                      : typeof answer === 'object'
                        ? ''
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

    return (
        <TemplatePopup count={count} onCancel={onCancel} onSubmit={() => onCreate(template)}>
            <p>{t('fromMedia.explain', placeholder)}</p>
            <TextField
                label={appText('roundName.label')}
                hint={appText('roundName.hint')}
                value={template.shortName}
                onChange={(shortName) => change({ shortName })}
            />
            <TextArea
                label={t('editor.question')}
                value={template.question}
                onChange={(question) => change({ question })}
            />
            <AnswerTypeChoice values={[answerType]} onChange={changeType} />
            <AnswerDetails values={[answerType]} onChange={changeType}>
                <TemplateAnswer
                    kind={answerKindOf(answerType)}
                    value={template.answer}
                    onChange={(answer) => change({ answer })}
                />
            </AnswerDetails>
            <TextArea
                label={t('editor.answerHint')}
                placeholder={t('editor.answerHintHint')}
                value={template.answerHint}
                onChange={(answerHint) => change({ answerHint })}
            />
            <InheritableSettings game={game} values={[answerType]} onChange={changeType} />
        </TemplatePopup>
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
    if (kind === 'none' || kind === 'map' || kind === 'spot') return null;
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
