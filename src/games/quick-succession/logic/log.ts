import type { LoggedEvent } from '@/application/gameModules/gameLogic.ts';
import type { LogKind, LogValues } from '@/domain/battle/logEntry.ts';
import { itemName } from '@/domain/items.ts';
import { roundOf, type Context, type Event } from './actions.ts';
import { buzzOf, isLiarAt, type LiarState } from './liar.ts';
import type { RoundState } from './round.ts';
import type { LiarRound } from './schema.ts';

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
        ...describeLiar(before, after, round),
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

function describePoints(before: RoundState, after: RoundState, { roundPoints }: Context): RoundEvent[] {
    return after.pointChanges
        .slice(before.pointChanges.length)
        .flatMap((points) =>
            Object.entries(points).map(([id, change]) =>
                entry('points', 'pointsChanged', [id], { change, total: (roundPoints[id] ?? 0) + change }),
            ),
        );
}
