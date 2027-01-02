import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { Card, FieldRow } from '@/presentation/widgets/Card.tsx';
import { ChoiceField } from '@/presentation/widgets/Choices.tsx';
import { common } from '@/presentation/widgets/commonValue.ts';
import { MixedItems } from '@/presentation/widgets/ItemsEditor.tsx';
import { IntegerField } from '@/presentation/widgets/NumberField.tsx';
import { poolReach } from '../logic/pool.ts';
import {
    MAX_OWN_QUESTIONS,
    MAX_POOL_QUESTIONS,
    type Game,
    type RapidEnd,
    type RapidRound,
} from '../logic/schema.ts';
import { PoolReachText } from './PoolEditor.tsx';
import { QuestionsEditor } from './QuestionsEditor.tsx';
import { useGameTexts } from './texts.ts';

interface RapidEditorProps {
    game: Game;
    /** More than one if several rounds are edited together. */
    rounds: readonly RapidRound[];
    onChange(change: (round: RapidRound) => RapidRound): void;
    media: MediaImporter;
}

const ENDS = ['pool', 'limited', 'round'] as const;
type EndChoice = (typeof ENDS)[number];
const DEFAULT_MAX = 5;

const choiceOf = (end: RapidEnd): EndChoice =>
    end.type === 'round' ? 'round' : end.max === undefined ? 'pool' : 'limited';
const maxOf = (end: RapidEnd) => (end.type === 'pool' ? end.max : undefined) ?? DEFAULT_MAX;

function endFor(choice: EndChoice, old: RapidEnd): RapidEnd {
    if (choice === 'round') return { type: 'round' };
    return choice === 'pool' ? { type: 'pool' } : { type: 'pool', max: maxOf(old) };
}

export function RapidEditor({ game, rounds, onChange, media }: RapidEditorProps) {
    const t = useGameTexts();
    const questions = common(rounds, (round) => round.questions);
    const end = common(rounds, (round) => choiceOf(round.end));
    const reach = poolReach(game);
    return (
        <>
            <Card icon="bolt" title={t('rapid.ownQuestions')}>
                {questions.isMixed ? (
                    <MixedItems text={t('rapid.differentQuestions')} />
                ) : (
                    <QuestionsEditor
                        name="questions"
                        label={t('rapid.ownQuestions')}
                        hint={t('rapid.ownQuestionsHint')}
                        questions={questions.value}
                        max={MAX_OWN_QUESTIONS}
                        media={media}
                        onChange={(change) =>
                            onChange((round) => ({ ...round, questions: change(round.questions) }))
                        }
                    />
                )}
            </Card>
            <Card icon="list" title={t('rapid.end')}>
                <ChoiceField
                    label={t('rapid.end')}
                    hidesLabel
                    {...end}
                    options={ENDS.map((value) => ({
                        value,
                        label: t(`rapid.ends.${value}`),
                        hint: t(`rapid.endHints.${value}`),
                    }))}
                    onChange={(choice) => onChange((round) => ({ ...round, end: endFor(choice, round.end) }))}
                />
                {!end.isMixed && end.value === 'limited' && (
                    <FieldRow>
                        <IntegerField
                            label={t('rapid.max')}
                            min={1}
                            max={MAX_POOL_QUESTIONS}
                            {...common(rounds, (round) => maxOf(round.end))}
                            onChange={(max) =>
                                onChange((round) => ({ ...round, end: { type: 'pool', max } }))
                            }
                        />
                    </FieldRow>
                )}
                {reach && end.value !== 'round' && <PoolReachText reach={reach} />}
            </Card>
        </>
    );
}
