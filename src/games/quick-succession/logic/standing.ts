import { onlyChanges } from '@/domain/battle/buzzerPoints.ts';
import type { Points } from '@/domain/battle/winCondition.ts';
import {
    addStrike,
    isLastStanding,
    playersLeft,
    strikeWinners,
    takeStrike,
    type StrikeCount,
    type Strikes,
} from '@/domain/strikes.ts';
import { idsOf, type Context } from './actions.ts';
import type { StrikeSettings } from './settings.ts';

/** What all kinds of rounds have in common in which the last one standing wins. */

export interface Standing {
    strikes: Strikes;
    strikeLimit: StrikeCount;
}

type Players = Pick<Context, 'players'>;

/** Who still takes part. */
export const stillIn = ({ strikes, strikeLimit }: Standing, context: Players) =>
    playersLeft(strikes, idsOf(context), strikeLimit);

export const isDecided = ({ strikes, strikeLimit }: Standing, context: Players) =>
    isLastStanding(strikes, idsOf(context), strikeLimit);

/** The host corrects a mistake. Returns the same state if this is not possible. */
export function correctStrike<S extends Standing>(
    state: S,
    { type, playerId }: { type: 'strike' | 'takeStrike'; playerId: string },
    context: Players,
): S {
    if (!idsOf(context).includes(playerId)) return state;
    const strikes =
        type === 'strike'
            ? addStrike(state.strikes, playerId, state.strikeLimit)
            : takeStrike(state.strikes, playerId);
    return strikes === state.strikes ? state : { ...state, strikes };
}

/** What everyone gets if the round ends now. Empty if nobody wins. */
export function pointsAtEnd(
    { strikes, strikeLimit: limit }: Standing,
    { nothingLeft, points }: StrikeSettings,
    isNothingLeft: boolean,
    context: Players,
): Points[] {
    const playerIds = idsOf(context);
    const winners = strikeWinners({ strikes, playerIds, limit, isNothingLeft, nothingLeft });
    const change = onlyChanges(Object.fromEntries(winners.map((id) => [id, points])));
    return change ? [change] : [];
}
