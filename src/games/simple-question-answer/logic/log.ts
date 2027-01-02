import type { GameEvent, LoggedEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import type { LogKind, LogValues } from '@/domain/battle/logEntry.ts';
import { bonusFor, countAnswers } from './judging.ts';
import { cellMediaOf, textsInCell } from './field.ts';
import { entriesOf, unknownTexts } from './lists.ts';
import { answerMediaId } from './media.ts';
import { isSolved, roundOf, type HostAction, type PlayerAction, type RoundState } from './round.ts';
import type { AnswerType, Game, Round } from './schema.ts';
import { toleranceAt } from './stepRounds.ts';

/** What the host can read in the log about a round. Each one is the key of a text below `log`. */
export const ROUND_EVENTS = [
    'closedByHost',
    'closedByTimer',
    'reopened',
    'solutionShown',
    'endedEarly',
    'growthStarted',
    'toleranceGrown',
    'hintShown',
    'placeShown',
    'cellShown',
    'cellsShown',
    'pointsCorrect',
    'pointsClose',
    'pointsBonus',
    'pointsWrong',
    'pointsWrongOther',
    'buzzed',
    'judgedCorrect',
    'judgedWrong',
    'counted',
    'banned',
    'allowed',
    'loggedIn',
    'freed',
    'answerShown',
    'answersShown',
    'textAccepted',
    'textRejected',
    'mediaStarted',
    'mediaRestarted',
    'mediaStopped',
    'mediaEnded',
    'mediaCovered',
    'mediaUncovered',
    'effectsSkipped',
    'timerStarted',
    'timerStopped',
    'timeUp',
] as const;
type RoundEventCode = (typeof ROUND_EVENTS)[number];

interface RoundEvent extends LoggedEvent {
    code: RoundEventCode;
}

interface Change {
    before: RoundState;
    after: RoundState;
    event: GameEvent<PlayerAction, HostAction>;
    context: RoundContext<Game>;
    round: Round;
}

const entry = (
    kind: LogKind,
    code: RoundEventCode,
    playerIds?: readonly string[],
    values?: LogValues,
): RoundEvent => ({ kind, code, ...(playerIds && { playerIds }), ...(values && { values }) });

export function describeEvents(
    before: RoundState | null,
    after: RoundState,
    event: GameEvent<PlayerAction, HostAction>,
    context: RoundContext<Game>,
): RoundEvent[] {
    const round = roundOf(context);
    // Media and a timer can start together with the round.
    const change = { before: before ?? { ...after, clips: {}, timer: null }, after, event, context, round };
    return [
        ...describeTimeUp(change),
        ...describePlayer(change),
        ...describeSteps(change),
        ...describePoints(change),
        ...describeMedia(change),
        ...describeTimer(change),
    ];
}

function describePlayer({ before, after, event, round }: Change): RoundEvent[] {
    if (event.from === 'player') {
        const { playerId } = event;
        if (after.buzzedBy !== null && before.buzzedBy === null) {
            return [entry('players', 'buzzed', [playerId])];
        }
        const isLoggedIn = event.action.type === 'answer' && after.answers[playerId];
        return isLoggedIn ? [entry('players', 'loggedIn', [playerId])] : [];
    }
    if (event.from === 'system') return [];
    const { action } = event;
    switch (action.type) {
        case 'judgeBuzz':
        case 'guess': {
            const judged = before.buzzedBy === null ? [] : [before.buzzedBy];
            return [
                entry('players', isJudgedCorrect(action, after) ? 'judgedCorrect' : 'judgedWrong', judged),
            ];
        }
        case 'setBanned':
            return [entry('players', action.banned ? 'banned' : 'allowed', [action.playerId])];
        case 'free': {
            const freed = Object.keys(before.answers).filter((id) => !after.answers[id]);
            return [entry('players', 'freed', freed)];
        }
        case 'showAnswer':
            return [entry('players', 'answerShown', [action.playerId])];
        case 'showAnswers':
            return [entry('players', 'answersShown')];
        case 'judgeText': {
            const { key, verdict } = action;
            const { answer, answerType } = round;
            const texts =
                answerType.type === 'field'
                    ? answerType.cells.flatMap((_, index) => textsInCell(index, after.answers))
                    : unknownTexts(entriesOf(answer), after.answers);
            const unknown = texts.find((found) => found.key === key);
            if (!unknown || verdict === null) return [];
            const code = verdict === false ? 'textRejected' : 'textAccepted';
            return [entry('players', code, unknown.playerIds, { text: unknown.text })];
        }
        default:
            return [];
    }
}

/** A guess is judged by the app, which ends the round if it is close enough. */
const isJudgedCorrect = (action: HostAction & { type: 'judgeBuzz' | 'guess' }, after: RoundState) =>
    action.type === 'judgeBuzz' ? action.correct : after.step === 'finished' && after.correct.length > 0;

/** For all others, it is about being close. */
const isRightOrWrong = (answerType: AnswerType) =>
    answerType.type === 'input' ||
    answerType.type === 'yesNo' ||
    answerType.type === 'multipleChoice' ||
    isCounted(answerType);

/** An answer has several parts, so the number of those that are right says more. */
const isCounted = ({ type }: AnswerType) => type === 'order' || type === 'nameMany' || type === 'field';

function describeSteps({ before, after, event, context, round }: Change): RoundEvent[] {
    const events: RoundEvent[] = [];
    const action = event.from === 'host' ? event.action.type : null;
    if (before.step === 'answering' && after.step === 'closed') {
        events.push(entry('round', action === 'closeAnswering' ? 'closedByHost' : 'closedByTimer'));
    }
    if (before.steps && after.steps) {
        if (after.steps.index !== before.steps.index) {
            events.push(
                round.answerType.type === 'hints'
                    ? entry('round', 'hintShown', undefined, { number: after.steps.index + 1 })
                    : entry('round', 'toleranceGrown', undefined, {
                          tolerance: toleranceAt(round.answerType, after.steps),
                      }),
            );
        } else if (after.steps.hasStarted && !before.steps.hasStarted) {
            events.push(
                round.answerType.type === 'hints'
                    ? entry('round', 'hintShown', undefined, { number: 1 })
                    : entry('round', 'growthStarted'),
            );
        }
    }
    if (action === 'reopen') events.push(entry('round', 'reopened'));
    // A cell can be opened again.
    if (event.from === 'host' && event.action.type === 'reveal' && after.revealed !== before.revealed) {
        const code = round.answerType.type === 'field' ? 'cellShown' : 'placeShown';
        events.push(entry('round', code, undefined, { number: event.action.index + 1 }));
    }
    if (action === 'revealAll') events.push(entry('round', 'cellsShown'));
    if (action === 'showSolution') events.push(entry('round', 'solutionShown'));
    // This is the normal end of a multibuzzer.
    if (action === 'endRound' && round.answerType.type !== 'multibuzzer') {
        events.push(entry('round', 'endedEarly'));
    }
    const isJudged =
        after.step === 'finished' &&
        (action === 'showSolution' || action === 'confirm' || action === 'reveal');
    if (isJudged && isCounted(round.answerType)) {
        const counts = countAnswers(round, after.answers, after.verdicts);
        for (const { id } of context.players) {
            const count = counts[id];
            if (count) events.push(entry('players', 'counted', [id], { count: count.right }));
        }
    } else if (isJudged && isRightOrWrong(round.answerType)) {
        // Always in the same order, no matter who was faster.
        const ids = context.players.map(({ id }) => id);
        const correct = ids.filter((id) => after.correct.includes(id));
        const wrong = ids.filter((id) => after.answers[id] && !after.correct.includes(id));
        if (correct.length > 0) events.push(entry('players', 'judgedCorrect', correct));
        if (wrong.length > 0) events.push(entry('players', 'judgedWrong', wrong));
    }
    return events;
}

function describePoints({ before, after, event, context, round }: Change): RoundEvent[] {
    const events: RoundEvent[] = [];
    const totals: Record<string, number> = { ...context.roundPoints };
    const add = (code: RoundEventCode, id: string, change: number) => {
        if (change === 0) return;
        const total = (totals[id] ?? 0) + change;
        totals[id] = total;
        events.push(entry('points', code, [id], { change, total }));
    };
    for (const points of after.pointChanges.slice(before.pointChanges.length)) {
        for (const [id, change] of Object.entries(points)) {
            if (
                event.from === 'host' &&
                (event.action.type === 'judgeBuzz' || event.action.type === 'guess')
            ) {
                const correct = isJudgedCorrect(event.action, after);
                add(
                    correct ? 'pointsCorrect' : id === before.buzzedBy ? 'pointsWrong' : 'pointsWrongOther',
                    id,
                    change,
                );
            } else {
                const bonus = bonusFor(context.game, round, after.answers, id);
                add(isRightOrWrong(round.answerType) ? 'pointsCorrect' : 'pointsClose', id, change - bonus);
                add('pointsBonus', id, bonus);
            }
        }
    }
    return events;
}

/** The name of the file without its folder. Null if there is no such file. */
function fileNameOf({ question, answerMedia = [], answerType }: Round, id: string): string | null {
    const part =
        question[Number(id)] ??
        answerMedia.find((_, index) => answerMediaId(index) === id) ??
        cellMediaOf(answerType).find((media) => media.id === id)?.part ??
        null;
    return part && (part.value.split('/').at(-1) ?? part.value);
}

function describeMedia({ before, after, event, round }: Change): RoundEvent[] {
    const command = event.from === 'host' ? event.action : null;
    const events: RoundEvent[] = [];
    const add = (code: RoundEventCode, id: string) => {
        const file = fileNameOf(round, id);
        if (file !== null) events.push(entry('media', code, undefined, { file }));
    };

    const changed = new Set<string>();
    // First what has stopped, as only one can play at a time.
    for (const [id, clip] of Object.entries(after.clips)) {
        const previous = before.clips[id];
        if (!previous?.playing || clip.playing) continue;
        changed.add(id);
        // That its effects run out quickly was already logged.
        if (previous.speed === undefined) add(clip.ended ? 'mediaEnded' : 'mediaStopped', id);
    }
    for (const [id, clip] of Object.entries(after.clips)) {
        if (!clip.playing || clip === before.clips[id]) continue;
        const isCommanded = command !== null && 'id' in command && command.id === id;
        if (isCommanded && command.type === 'forward') add('effectsSkipped', id);
        else if (isCommanded && command.type === 'clip' && command.command === 'restart') {
            add('mediaRestarted', id);
        } else if (!before.clips[id]?.playing) add('mediaStarted', id);
        changed.add(id);
    }

    for (const id of Object.keys(after.removals)) if (!before.removals[id]) add('effectsSkipped', id);

    // With the solution, everything is uncovered anyway. And covering often only follows from stopping.
    if (isSolved(after)) return events;
    const isNew = (id: string, others: readonly string[]) => !others.includes(id) && !changed.has(id);
    for (const id of after.covered) if (isNew(id, before.covered)) add('mediaCovered', id);
    for (const id of before.covered) if (isNew(id, after.covered)) add('mediaUncovered', id);
    return events;
}

function describeTimeUp({ before, after }: Change): RoundEvent[] {
    return after.timeUpAt !== before.timeUpAt ? [entry('timer', 'timeUp')] : [];
}

function describeTimer({ before, after }: Change): RoundEvent[] {
    if (after.timer === before.timer) return [];
    if (after.timer) {
        return [entry('timer', 'timerStarted', undefined, { count: after.timer.seconds })];
    }
    // Otherwise, it is clear why it is gone. And one that has run out cannot be stopped anymore.
    const isStopped = after.step === before.step && !isOver(before);
    return isStopped ? [entry('timer', 'timerStopped')] : [];
}

/** Whether the timer has already run out. */
const isOver = ({ timer, timeUpAt }: RoundState) =>
    timer !== null && timeUpAt === timer.since + timer.seconds * 1000;
