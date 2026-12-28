import type { GameEditorProps, RoundEditorProps } from '@/presentation/gameModules/gameUi.ts';
import { Card } from '@/presentation/widgets/Card.tsx';
import { TextArea, TextField } from '@/presentation/widgets/Fields.tsx';
import { changeAnswerType } from '../logic/editing.ts';
import {
    answerKindOf,
    type Answering,
    type AnswerType,
    type Game,
    type Round,
    type Solution,
} from '../logic/schema.ts';
import { AnswerField } from './AnswerField.tsx';
import { AnswerSettings } from './AnswerSettings.tsx';
import { AnswerTypeChoice } from './AnswerTypeChoice.tsx';
import { common } from './common.ts';
import styles from './Editor.module.css';
import { QuantityEditor } from './EstimationEditor.tsx';
import { OptionsEditor } from './OptionsEditor.tsx';
import { QuestionEditor } from './QuestionEditor.tsx';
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
                questions={rounds.map(({ question }) => question)}
                onChange={(change) => onChange((round) => ({ ...round, question: change(round.question) }))}
                media={media}
            />
            <AnswerEditor
                game={game}
                values={rounds}
                onChange={(change) =>
                    onChange(({ shortName, question, ...answering }) => ({
                        ...(shortName !== undefined && { shortName }),
                        question,
                        ...change(answering),
                    }))
                }
            />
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
}

/** The same answer has to fit everywhere. */
function lowestMaxDecimals(values: readonly Answering[]): number | undefined {
    const limits = values.flatMap(({ answerType }) =>
        answerType.type === 'estimation' && answerType.maxDecimals !== undefined
            ? [answerType.maxDecimals]
            : [],
    );
    return limits.length > 0 ? Math.min(...limits) : undefined;
}

/** Answer type, answer, hint and settings. Optional fields are left out if they are empty. */
function AnswerEditor({ game, values, onChange }: AnswerEditorProps) {
    const t = useGameTexts();
    const answer = common(values, (value) => value.answer);
    const answerHint = common(values, (value) => value.answerHint ?? '');
    const kind = common(values, ({ answerType }) => answerKindOf(answerType));

    const changeAnswer = (changed: Solution | null) =>
        onChange(({ answer: _old, ...rest }) => (changed === null ? rest : { ...rest, answer: changed }));
    const changeHint = (text: string) =>
        onChange(({ answerHint: _old, ...rest }) => (text === '' ? rest : { ...rest, answerHint: text }));
    const answerTypes = values.map(({ answerType }) => answerType);
    const changeType = (change: (value: AnswerType) => AnswerType) =>
        onChange((value) => changeAnswerType(value, change(value.answerType)));
    const type = common(answerTypes, (value) => value.type);
    const estimations = answerTypes.filter((value) => value.type === 'estimation');
    const choices = answerTypes.filter((value) => value.type === 'multipleChoice');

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
            maxDecimals={lowestMaxDecimals(values)}
            onChange={changeAnswer}
        />
    );

    return (
        <>
            <Card icon="check" title={t('editor.answerCard')}>
                <AnswerTypeChoice values={answerTypes} onChange={changeType} />
                {!type.isMixed && type.value === 'estimation' ? (
                    <QuantityEditor
                        values={estimations}
                        onChange={(change) =>
                            changeType((value) => (value.type === 'estimation' ? change(value) : value))
                        }
                    >
                        {answerField}
                    </QuantityEditor>
                ) : (
                    answerField
                )}
                {!type.isMixed && type.value === 'multipleChoice' && (
                    <OptionsEditor
                        values={choices}
                        onChange={(change) =>
                            changeType((value) => (value.type === 'multipleChoice' ? change(value) : value))
                        }
                    />
                )}
                <TextArea
                    label={t('editor.answerHint')}
                    placeholder={t('editor.answerHintHint')}
                    value={answerHint.value}
                    isMixed={answerHint.isMixed}
                    onChange={changeHint}
                />
            </Card>
            <Card
                icon="settings"
                title={t('editor.settingsCard')}
                hint={type.isMixed ? t('editor.settingsNeedType') : t('editor.settingsHint')}
            >
                {!type.isMixed && <AnswerSettings game={game} values={answerTypes} onChange={changeType} />}
            </Card>
        </>
    );
}
