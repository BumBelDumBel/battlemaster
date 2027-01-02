import type { LoggedEvent } from '@/application/gameModules/gameLogic.ts';
import type { LogKind, LogValues } from '@/domain/battle/logEntry.ts';
import { itemName } from '@/domain/items.ts';
import { isOut } from '@/domain/strikes.ts';
import { roundOf, type Context, type Event, type HostAction } from './actions.ts';
import { buzzOf, isLiarAt, type LiarState } from './liar.ts';
import type { RoundState } from './round.ts';
import { poolOf, questionsOf } from './pool.ts';
import { poolStateAfter, type RapidState } from './rapid.ts';
import type { HigherLowerState } from './higherLower.ts';
import type { HigherLowerRound, LiarRound, RapidRound } from './schema.ts';

/** What the host can read in the log about a round. Each one is the key of a text below `log`. */
export const ROUND_EVENTS = [
    'started',
    'paused',
    'continued',
    'buzzed',
    'wasLiar',
    'wasTruth',
    'liarMissed',
    'truthPassed',
    'wasTrue',
    'wasFalse',
    'higher',
    'lower',
    'equal',
    'choicesClosed',
    'timerStarted',
    'timerStopped',
    'mistake',
    'spared',
    'strikeGiven',
    'strikeTaken',
    'out',
    'backIn',
    'skipped',
    'skippedBack',
    'poolUsedUp',
    'endedEarly',
    'pointsChanged',
] as const;
type RoundEventCode = (typeof ROUND_EVENTS)[number];

interface RoundEvent extends LoggedEvent {
    code: RoundEventCode;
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
    event: Event,
    context: Context,
): RoundEvent[] {
    if (!before) return [];
    const round = roundOf(context);
    return [
        ...(before.kind === 'liar' && after.kind === 'liar' && round.kind === 'liar'
            ? describeLiar(before, after, round)
            : []),
        ...(before.kind === 'rapid' && after.kind === 'rapid' && round.kind === 'rapid'
            ? describeRapid(before, after, event, round, context)
            : []),
        ...(before.kind === 'higherLower' && after.kind === 'higherLower' && round.kind === 'higherLower'
            ? describeHigherLower(before, after, event, round)
            : []),
        ...describeCourse(before, after, event),
        ...describePoints(before, after, context),
    ];
}

/** Starting, pausing and ending, which is the same for all kinds. */
function describeCourse(before: RoundState, after: RoundState, event: Event): RoundEvent[] {
    if (before.step === after.step) return [];
    if (after.step === 'countdown') {
        return [entry('round', before.step === 'ready' ? 'started' : 'continued')];
    }
    if (after.step === 'paused') return [entry('round', 'paused')];
    const isEnd = event.from === 'host' && event.action.type === 'endRound';
    return isEnd ? [entry('round', 'endedEarly')] : [];
}

function describeLiar(before: LiarState, after: LiarState, round: LiarRound): RoundEvent[] {
    const { position } = before;
    const item = itemName(round.items[position] ?? {});
    const playerId = buzzOf({ buzzes: after.buzzes, position });
    if (after.step !== before.step && playerId !== null) {
        if (after.step === 'buzzed') return [entry('players', 'buzzed', [playerId], { item })];
        if (after.step === 'revealed') {
            return [
                entry('players', isLiarAt(round, position) ? 'wasLiar' : 'wasTruth', [playerId], { item }),
            ];
        }
    }
    const isOver = before.step === 'item' && (after.position !== position || after.step === 'over');
    return isOver
        ? [entry('round', isLiarAt(round, position) ? 'liarMissed' : 'truthPassed', undefined, { item })]
        : [];
}

function describeRapid(
    before: RapidState,
    after: RapidState,
    event: Event,
    round: RapidRound,
    { game }: Context,
): RoundEvent[] {
    const nameOf = (question: number) => itemName(questionsOf(game, round, after)[question] ?? {});
    const action = event.from === 'host' ? event.action : null;
    const events: RoundEvent[] = [];
    if (after.skipped !== before.skipped) {
        const isBack = after.skipped < before.skipped;
        const item = nameOf(Math.min(after.skipped, before.skipped));
        events.push(entry('round', isBack ? 'skippedBack' : 'skipped', undefined, { item }));
    }
    for (const { question, solution, wrong } of after.results.slice(before.results.length)) {
        const item = nameOf(question);
        events.push(entry('round', solution ? 'wasTrue' : 'wasFalse', undefined, { item }));
        if (wrong.length > 0) events.push(entry('players', after.isSpared ? 'spared' : 'mistake', wrong));
    }
    const isPoolUsed = after.step === 'finished' && round.end.type === 'pool' && poolOf(game).length > 0;
    return [
        ...events,
        ...describeStrikes(before, after, action),
        ...(isPoolUsed && poolStateAfter(after, round).poolPosition >= poolOf(game).length
            ? [entry('round', 'poolUsedUp')]
            : []),
    ];
}

function describeHigherLower(
    before: HigherLowerState,
    after: HigherLowerState,
    event: Event,
    round: HigherLowerRound,
): RoundEvent[] {
    const action = event.from === 'host' ? event.action : null;
    const events: RoundEvent[] = [];
    if (action?.type === 'startTimer' && after.timer) {
        events.push(entry('timer', 'timerStarted', undefined, { count: after.timer.seconds }));
    }
    if (action?.type === 'stopTimer') events.push(entry('timer', 'timerStopped'));
    if (after.isClosed && !before.isClosed) events.push(entry('timer', 'choicesClosed'));
    for (const { item, solution, wrong } of after.results.slice(before.results.length)) {
        const values = {
            item: itemName(round.items[item] ?? {}),
            other: itemName(round.items[item - 1] ?? {}),
        };
        events.push(entry('round', solution, undefined, values));
        if (wrong.length > 0) events.push(entry('players', after.isSpared ? 'spared' : 'mistake', wrong));
    }
    return [...events, ...describeStrikes(before, after, action)];
}

type WithStrikes = Pick<RapidState, 'strikes' | 'strikeLimit'>;

/** What the host has corrected, and who is out or back in because of a strike. */
function describeStrikes(before: WithStrikes, after: WithStrikes, action: HostAction | null): RoundEvent[] {
    if (before.strikes === after.strikes) return [];
    const ids = Object.keys(after.strikes);
    const isOutIn = ({ strikes, strikeLimit }: WithStrikes, id: string) => isOut(strikes, id, strikeLimit);
    const isNowOut = ids.filter((id) => !isOutIn(before, id) && isOutIn(after, id));
    const isBack = ids.filter((id) => isOutIn(before, id) && !isOutIn(after, id));
    return [
        ...(action?.type === 'strike' ? [entry('players', 'strikeGiven', [action.playerId])] : []),
        ...(action?.type === 'takeStrike' ? [entry('players', 'strikeTaken', [action.playerId])] : []),
        ...(isNowOut.length > 0 ? [entry('players', 'out', isNowOut)] : []),
        ...(isBack.length > 0 ? [entry('players', 'backIn', isBack)] : []),
    ];
}

function describePoints(before: RoundState, after: RoundState, { roundPoints }: Context): RoundEvent[] {
    return after.pointChanges
        .slice(before.pointChanges.length)
        .flatMap((points) =>
            Object.entries(points).map(([id, change]) =>
                entry('points', 'pointsChanged', [id], { change, total: (roundPoints[id] ?? 0) + change }),
            ),
        );
}
