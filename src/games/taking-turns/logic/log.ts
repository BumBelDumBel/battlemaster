import type { GameEvent, LoggedEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import type { LogKind, LogValues } from '@/domain/battle/logEntry.ts';
import { isOut, strikesOf } from '@/domain/strikes.ts';
import { titleOf, type Item } from '@/domain/items.ts';
import { nameOfEntry } from '@/domain/texts/matching.ts';
import type { Move } from './board.ts';
import { categoriesOf, valuesOf } from './match.ts';
import { allItems } from './sort.ts';
import { roundOf, type HostAction, type PlayerAction, type RoundState } from './round.ts';
import type { Game, Round } from './schema.ts';

/** What the host can read in the log about a round. Each one is the key of a text below `log`. */
export const ROUND_EVENTS = [
    'turn',
    'placed',
    'right',
    'wrong',
    'strikeGiven',
    'strikeTaken',
    'out',
    'backIn',
    'decided',
    'reopened',
    'tiebreakerStarted',
    'endedEarly',
    'pointsWon',
    'timerStarted',
    'timerStopped',
    'timeUp',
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

/** Pictures without a text are called like their file. */
const nameOfItem = ({ text = '', image = '' }: Item) => text.trim() || titleOf(image.split('/').at(-1) ?? '');

function nameOf(round: Round, { item, place }: Move): string {
    switch (round.kind) {
        case 'sort':
            return nameOfItem(allItems(round)[item] ?? {});
        case 'list':
            return nameOfEntry(round.entries[item]?.text ?? '');
        case 'match':
            return [categoriesOf(round)[place], valuesOf(round)[item]]
                .map((side) => nameOfItem(side ?? {}))
                .join(' – ');
    }
}

/**
 * Remembering mistakes is a part of the game, and the host should not have an advantage when helping someone. So the
 * log only names what was right.
 */
export function describeEvents(
    before: RoundState | null,
    after: RoundState,
    event: GameEvent<PlayerAction, HostAction>,
    context: RoundContext<Game>,
): RoundEvent[] {
    if (!before) return [entry('players', 'turn', [after.turn])];
    return [
        ...describeTimer(before, after),
        ...(event.from === 'host' ? describeAction(before, after, event.action, context) : []),
        ...describeStanding(before, after),
        ...describePoints(before, after, context),
    ];
}

function describeTimer(before: RoundState, after: RoundState): RoundEvent[] {
    if (after.timeUpAt !== before.timeUpAt) return [entry('timer', 'timeUp')];
    if (after.timer && after.timer !== before.timer) {
        return [entry('timer', 'timerStarted', undefined, { count: after.timer.seconds })];
    }
    return [];
}

function describeAction(
    before: RoundState,
    after: RoundState,
    action: HostAction,
    context: RoundContext<Game>,
): RoundEvent[] {
    const { turn } = before;
    switch (action.type) {
        case 'place':
            return before.step === 'turn' ? [entry('players', 'placed', [turn])] : [];
        case 'reveal':
        case 'accept': {
            const added = after.solved[before.solved.length];
            return added
                ? [entry('players', 'right', [turn], { item: nameOf(roundOf(context), added) })]
                : [entry('players', 'wrong', [turn])];
        }
        case 'strike':
            return [entry('players', 'strikeGiven', [action.playerId])];
        case 'takeStrike':
            return [entry('players', 'strikeTaken', [action.playerId])];
        case 'stopTimer':
            return [entry('timer', 'timerStopped')];
        case 'startTiebreaker':
            return [entry('round', 'tiebreakerStarted')];
        case 'endRound':
            return [entry('round', 'endedEarly')];
        default:
            return [];
    }
}

/** What has changed because of it, no matter why. */
function describeStanding(before: RoundState, after: RoundState): RoundEvent[] {
    const limit = after.strikeLimit;
    const changed = Object.keys(after.strikes).filter(
        (id) => strikesOf(before.strikes, id) !== strikesOf(after.strikes, id),
    );
    const isNowOut = changed.filter((id) => isOut(after.strikes, id, limit));
    const isBack = changed.filter((id) => isOut(before.strikes, id, limit));
    const wasDecided = before.step === 'decided';
    const isTiebreaker = after.hasTiebreaker && !before.hasTiebreaker;
    const isPlaying = after.step === 'turn' || after.step === 'placed';
    return [
        ...(isNowOut.length > 0 ? [entry('players', 'out', isNowOut)] : []),
        ...(isBack.length > 0 ? [entry('players', 'backIn', isBack)] : []),
        ...(after.step === 'decided' && !wasDecided ? [entry('round', 'decided')] : []),
        ...(isPlaying && wasDecided && !isTiebreaker ? [entry('round', 'reopened')] : []),
        ...(isPlaying && (wasDecided || after.turn !== before.turn)
            ? [entry('players', 'turn', [after.turn])]
            : []),
    ];
}

function describePoints(before: RoundState, after: RoundState, { roundPoints }: RoundContext<Game>) {
    return after.pointChanges
        .slice(before.pointChanges.length)
        .flatMap((points) =>
            Object.entries(points).map(([id, change]) =>
                entry('points', 'pointsWon', [id], { change, total: (roundPoints[id] ?? 0) + change }),
            ),
        );
}
