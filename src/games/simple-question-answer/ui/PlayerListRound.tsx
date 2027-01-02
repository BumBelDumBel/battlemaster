import { useState } from 'react';
import { textKey } from '@/domain/texts/matching.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { entriesOf, MAX_TEXTS, punishesWrong } from '../logic/lists.ts';
import { MAX_ANSWER_LENGTH, type GivenAnswer } from '../logic/round.ts';
import type { NameManyType, Round } from '../logic/schema.ts';
import { collectsAnswers, resolveSettings } from '../logic/settings.ts';
import { FoundList, TextLists } from './ListBoard.tsx';
import styles from './ListBoard.module.css';
import { PlayerStage, type PlayerProps } from './PlayerStage.tsx';
import { PointWinners } from '@/presentation/widgets/PointWinners.tsx';
import roundStyles from './Round.module.css';
import { useGameTexts } from './texts.ts';
import { useAnswerDraft } from './useAnswerDraft.ts';

interface PlayerListRoundProps extends PlayerProps {
    round: Round;
    answerType: NameManyType;
}

interface Typed {
    texts: readonly string[];
    /** What is in the field. */
    text: string;
}

const typedOf = (answer: GivenAnswer | null): Typed =>
    answer && 'texts' in answer
        ? { texts: answer.texts, text: answer.unfinished ?? '' }
        : { texts: [], text: '' };

function answerOf({ texts, text }: Typed): GivenAnswer | null {
    const isEmpty = text.trim() === '';
    if (isEmpty && texts.length === 0) return null;
    return { texts: [...texts], ...(!isEmpty && { unfinished: text }) };
}

/** Everyone types one answer after another, which are collected above the field. */
export function PlayerListRound(props: PlayerListRoundProps) {
    const { game, answerType, view, you, players, act } = props;
    const t = useGameTexts();
    const { points, timer } = resolveSettings(game, answerType);
    const canType = view.step === 'answering' && !view.isLocked && !view.ownAnswer;
    const [typed, setTyped] = useState(() => typedOf(view.ownDraft));
    const [couldType, setCouldType] = useState(canType);
    if (couldType !== canType) {
        setCouldType(canType);
        // The host might have opened answering again.
        if (canType) setTyped(typedOf(view.ownDraft));
    }

    const board = () => {
        if (view.solution !== null) {
            return (
                <FoundList
                    entries={Array.isArray(view.solution) ? view.solution : entriesOf(undefined)}
                    isComplete={answerType.isComplete}
                    players={players}
                    answers={view.shown}
                    parts={view.parts}
                    you={you}
                />
            );
        }
        if (canType) {
            return (
                <OwnTexts
                    texts={typed.texts}
                    onRemove={(text) =>
                        setTyped({ ...typed, texts: typed.texts.filter((other) => other !== text) })
                    }
                />
            );
        }
        if (view.isLocked) return null;
        const own = view.ownAnswer ? { [you]: view.ownAnswer } : {};
        return <TextLists players={players} answers={{ ...own, ...view.shown }} parts={view.parts} />;
    };

    const status = () => {
        if (view.points) return <PointWinners points={view.points} players={players} />;
        if (view.isLocked) return <p className={roundStyles.hint}>{t('list.waitForStart')}</p>;
        const count = view.counts[you] ?? 0;
        return (
            <div className={`${roundStyles.ownAnswer} bm-own-answer`}>
                <p>{t('list.ownCount', { count })}</p>
                <p className={roundStyles.hint}>
                    {t(view.step === 'answering' ? 'play.waitForOthers' : 'play.judging')}
                </p>
            </div>
        );
    };

    return (
        <PlayerStage
            {...props}
            board={board()}
            panel={
                canType ? (
                    <TextsForm
                        typed={typed}
                        warning={
                            punishesWrong(points)
                                ? `${t(points.strategy === 'risky' ? 'list.risky' : 'list.costs')} ${t('list.unfinished')}`
                                : null
                        }
                        draft={view.ownDraft}
                        onChange={setTyped}
                        onDraft={(answer) => act({ type: 'draft', answer })}
                        onLogIn={
                            collectsAnswers(timer) ? undefined : (answer) => act({ type: 'answer', answer })
                        }
                    />
                ) : (
                    <div role="status">{status()}</div>
                )
            }
        />
    );
}

interface OwnTextsProps {
    texts: readonly string[];
    onRemove(text: string): void;
}

/** The newest one comes first, so that it is always visible. */
function OwnTexts({ texts, onRemove }: OwnTextsProps) {
    const t = useGameTexts();
    return (
        <section className={`${styles.own} bm-own-texts`} aria-label={t('list.own')}>
            <h3>{t('list.own')}</h3>
            <ul>
                {texts.toReversed().map((text) => (
                    <li key={text}>
                        {text}
                        <button
                            type="button"
                            aria-label={t('list.remove', { text })}
                            onClick={() => onRemove(text)}
                        >
                            <Icon name="close" />
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}

interface TextsFormProps {
    typed: Typed;
    /** If wrong answers cost something. */
    warning: string | null;
    /** What the host knows. */
    draft: GivenAnswer | null;
    onChange(typed: Typed): void;
    onDraft(answer: GivenAnswer | null): void;
    /** Missing if the timer decides when it is over. */
    onLogIn: ((answer: GivenAnswer) => void) | undefined;
}

/** Only exists as long as something can be typed, so that nothing is sent afterwards. */
function TextsForm({ typed, warning, draft, onChange, onDraft, onLogIn }: TextsFormProps) {
    const t = useGameTexts();
    const [refused, setRefused] = useState<string | null>(null);
    const { texts, text } = typed;
    const answer = answerOf(typed);
    const isFull = texts.length >= MAX_TEXTS;
    useAnswerDraft(answer, draft, onDraft);
    const add = () => {
        const added = text.trim();
        if (added === '' || isFull) return;
        const known = texts.find((other) => textKey(other) === textKey(added));
        setRefused(known ?? null);
        onChange({ texts: known === undefined ? [...texts, added] : texts, text: '' });
    };
    return (
        <form
            className={styles.form}
            onSubmit={(event) => {
                event.preventDefault();
                add();
            }}
        >
            {warning !== null && <p className={styles.warning}>{warning}</p>}
            <div className={`${styles.row} ${roundStyles.form}`}>
                <TextField
                    label={t('list.field')}
                    hidesLabel
                    placeholder={t('list.field')}
                    autoFocus
                    maxLength={MAX_ANSWER_LENGTH}
                    value={text}
                    onChange={(changed) => {
                        setRefused(null);
                        onChange({ texts, text: changed });
                    }}
                />
                <Button type="submit" icon="plus" disabled={text.trim() === '' || isFull}>
                    {t('list.add')}
                </Button>
            </div>
            <p className={roundStyles.hint} role="status">
                {isFull
                    ? t('list.full')
                    : refused !== null
                      ? t('list.alreadyThere', { text: refused })
                      : t('list.fieldHint')}
            </p>
            {onLogIn && (
                <Button
                    look="primary"
                    size="large"
                    disabled={!answer}
                    onClick={() => answer && onLogIn(answer)}
                >
                    {t('play.logIn')}
                </Button>
            )}
        </form>
    );
}
