import type { ReactNode } from 'react';
import { suggestTolerances } from '@/domain/numbers/tolerance.ts';
import type { GameEditorProps, MediaImporter, RoundEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { Card } from '@/presentation/widgets/Card.tsx';
import { TextArea, TextField } from '@/presentation/widgets/Fields.tsx';
import { changeAnswerType } from '../logic/editing.ts';
import { entriesOf } from '../logic/lists.ts';
import {
    answerKindOf,
    hasBuzzer,
    isYear,
    maxDecimalsOf,
    spotTargetOf,
    targetOf,
    type Answering,
    type AnswerType,
    type Game,
    type Round,
    type Solution,
} from '../logic/schema.ts';
import { AnswerDetails } from './AnswerDetails.tsx';
import { AnswerField } from './AnswerField.tsx';
import { AnswerMediaEditor } from './AnswerMediaEditor.tsx';
import { AnswerTypeChoice } from './AnswerTypeChoice.tsx';
import { common } from '@/presentation/widgets/commonValue.ts';
import styles from './Editor.module.css';
import { QuestionEditor } from './QuestionEditor.tsx';
import { InheritableSettings } from './SettingsFields.tsx';
import { useGameTexts } from './texts.ts';

export function DefaultsEditor({ game, onChange }: GameEditorProps<Game>) {
    const t = useGameTexts();
    const { question, ...answering } = game.defaults;
    const change = (text: string | undefined, changed: Answering) => {
        const defaults = text ? { ...changed, question: text } : changed;
        onChange({ ...game, defaults });
    };
    return (
        <div className={styles.editor}>
            <Card icon="question" title={t('editor.question')}>
                <TextArea
                    label={t('editor.question')}
                    hidesLabel
                    placeholder={t('editor.defaultQuestionExample')}
                    value={question ?? ''}
                    onChange={(text) => change(text, answering)}
                />
            </Card>
            <AnswerEditor
                game={game}
                values={[answering]}
                onChange={(changeAnswer) => change(question, changeAnswer(answering))}
            />
        </div>
    );
}

export function RoundEditor({ game, rounds, onChange, media }: RoundEditorProps<Game, Round>) {
    return (
        <div className={styles.editor}>
            <QuestionEditor
                game={game}
                canBuzz={rounds.some(({ answerType }) => hasBuzzer(answerType))}
                questions={rounds.map(({ question }) => question)}
                onChange={(change) => onChange((round) => ({ ...round, question: change(round.question) }))}
                media={media}
            />
            <AnswerEditor
                game={game}
                values={rounds}
                media={media}
                onChange={(change) =>
                    onChange(({ shortName, question, answerMedia, ...answering }) => ({
                        ...(shortName !== undefined && { shortName }),
                        question,
                        ...(answerMedia && { answerMedia }),
                        ...change(answering),
                    }))
                }
            >
                <AnswerMediaEditor
                    lists={rounds.map(({ answerMedia = [] }) => answerMedia)}
                    onChange={(change) =>
                        onChange(({ answerMedia = [], ...round }) => {
                            const changed = change(answerMedia);
                            return changed.length > 0 ? { ...round, answerMedia: changed } : round;
                        })
                    }
                    media={media}
                />
            </AnswerEditor>
        </div>
    );
}

/** Part of the title of the page. */
export function RoundNameEditor({ rounds, onChange }: Omit<RoundEditorProps<Game, Round>, 'media' | 'game'>) {
    const t = useGameTexts();
    const { value, isMixed } = common(rounds, ({ shortName }) => shortName ?? '');
    return (
        <TextField
            label={t('editor.shortName')}
            hidesLabel
            placeholder={t('editor.shortName')}
            title={t('editor.shortNameHint')}
            value={value}
            isMixed={isMixed}
            onChange={(text) =>
                onChange(({ shortName: _old, ...rest }) =>
                    text === '' ? rest : { ...rest, shortName: text },
                )
            }
        />
    );
}

interface AnswerEditorProps {
    game: Game;
    /** More than one if several rounds are edited together. */
    values: readonly Answering[];
    /** The change applies to every value. */
    onChange(change: (value: Answering) => Answering): void;
    /** The defaults have no pictures. */
    media?: MediaImporter;
    /** Shown below the answer. */
    children?: ReactNode;
}

/** A tolerance in percent needs something that it is a part of. */
const canSuggest = (answer: Solution | undefined): answer is number =>
    typeof answer === 'number' && answer !== 0;

/** Answer type, answer, hint and settings. Optional fields are left out if they are empty. */
function AnswerEditor({ game, values, onChange, media, children }: AnswerEditorProps) {
    const t = useGameTexts();
    const answer = common(values, (value) => value.answer);
    const answerHint = common(values, (value) => value.answerHint ?? '');
    const kind = common(values, ({ answerType }) => answerKindOf(answerType));

    const target = answer.isMixed ? null : targetOf(answer.value);
    const spot = answer.isMixed ? null : spotTargetOf(answer.value);
    const pinned = target ?? spot;

    const changeAnswer = (changed: Solution | null) =>
        onChange(({ answer: _old, ...rest }) => (changed === null ? rest : { ...rest, answer: changed }));
    const changeHint = (text: string) =>
        onChange(({ answerHint: _old, ...rest }) => (text === '' ? rest : { ...rest, answerHint: text }));
    const answerTypes = values.map(({ answerType }) => answerType);
    const changeType = (change: (value: AnswerType) => AnswerType) =>
        onChange((value) => changeAnswerType(value, change(value.answerType)));
    const type = common(answerTypes, (value) => value.type);

    const suggestSteps = () =>
        onChange((value) =>
            value.answerType.type === 'tolerance' && canSuggest(value.answer)
                ? {
                      ...value,
                      answerType: { ...value.answerType, steps: suggestTolerances(value.answer) },
                  }
                : value,
        );

    const answerField = kind.isMixed ? (
        <TextField
            name="answer"
            label={t('editor.answer')}
            hint={t('editor.answerNeedsType')}
            // Some need a number, and others a text.
            disabled
            value=""
            isMixed={answer.isMixed}
            onChange={() => undefined}
        />
    ) : (
        <AnswerField
            // Dates and colors look the same as texts.
            key={kind.value}
            kind={kind.value}
            {...answer}
            // The same answer has to fit everywhere.
            maxDecimals={Math.min(...answerTypes.map(maxDecimalsOf))}
            isGrouped={!answerTypes.every(isYear)}
            listHint={type.value === 'nameMany' ? t('list.entriesHint') : undefined}
            onChange={changeAnswer}
        />
    );

    return (
        <>
            <Card icon="check" title={t('editor.answerCard')}>
                <AnswerTypeChoice values={answerTypes} onChange={changeType} />
                <AnswerDetails
                    values={answerTypes}
                    onChange={changeType}
                    media={media}
                    onSuggestSteps={
                        values.some((value) => canSuggest(value.answer)) ? suggestSteps : undefined
                    }
                    mapAnswer={{ target, isMixed: answer.isMixed, onChange: changeAnswer }}
                    entries={answer.isMixed ? [] : entriesOf(answer.value)}
                    spotAnswer={{ target: spot, isMixed: answer.isMixed, onChange: changeAnswer }}
                >
                    {answerField}
                </AnswerDetails>
                <TextArea
                    label={t('editor.answerHint')}
                    placeholder={t('editor.answerHintHint')}
                    value={answerHint.value}
                    isMixed={answerHint.isMixed}
                    onChange={changeHint}
                />
                {children}
            </Card>
            <Card
                icon="settings"
                title={t('editor.settingsCard')}
                hint={type.isMixed ? t('editor.settingsNeedType') : t('editor.settingsHint')}
            >
                {!type.isMixed && (
                    <InheritableSettings
                        game={game}
                        values={answerTypes}
                        hasNoBonus={pinned?.type === 'point' && pinned.radius === undefined}
                        onChange={changeType}
                    />
                )}
            </Card>
        </>
    );
}
