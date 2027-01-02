import { z } from 'zod';
import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import { onlyChanges } from '@/domain/battle/buzzerPoints.ts';
import type { Points } from '@/domain/battle/winCondition.ts';
import {
    addStrike,
    isLastStanding,
    isOut,
    strikeCountSchema,
    strikesOf,
    strikesSchema,
    strikeWinners,
    takeStrike,
} from '@/domain/strikes.ts';
import { endOfTimer, runningTimerSchema } from '@/domain/timer.ts';
import { boardShape, moveSchema, type Move } from './board.ts';
import { rulesFor } from './kinds.ts';
import type { Game, Round } from './schema.ts';
import { resolveSettings, type TurnSeconds } from './settings.ts';

/** The course of a single round, see the chart in docs/spec/taking-turns.md. It is the same for all kinds. */

const STEPS = ['turn', 'placed', 'decided', 'finished'] as const;

/** What everyone can see. */
const viewShape = {
    step: z.enum(STEPS),
    /** Whose turn it is. After the decision, whose turn it was. */
    turn: z.string(),
    strikes: strikesSchema,
    /** With how many of them a player is out. */
    strikeLimit: strikeCountSchema,
    timer: runningTimerSchema.nullable(),
    ...boardShape,
    /** Waits for the host to make sure that this is what the player meant, and to reveal whether it is right. */
    placed: moveSchema.nullable(),
};

export const playerViewSchema = z.object({
    ...viewShape,
    /** What everyone has got. Null until the round is finished. */
    points: z.record(z.string(), z.number()).nullable(),
});
export type PlayerView = z.infer<typeof playerViewSchema>;

/** The complete state, as the host knows it. Players only do not know whether something placed is right. */
export interface RoundState extends Omit<PlayerView, 'points'> {
    /** Who got a strike in the last turn, as long as nothing else has happened. Taking it back also brings back the turn. */
    lastStrike: string | null;
    /** When the last timer has run out, so that this only happens once. */
    timeUpAt: number | null;
    pointChanges: readonly Points[];
}

/** Players say everything aloud, so there is nothing they can do. */
export const playerActionSchema = z.never();
export type PlayerAction = z.infer<typeof playerActionSchema>;

export type HostAction =
    /** Puts something onto the board, or moves it to another place. */
    | { type: 'place'; move: Move }
    | { type: 'takeBack' }
    /** Shows whether what was placed is right. */
    | { type: 'reveal' }
    /** The host has already decided that it is right. */
    | { type: 'accept'; move: Move }
    /** If it is the turn of this player, the next one follows. */
    | { type: 'strike'; playerId: string }
    | { type: 'takeStrike'; playerId: string }
    | { type: 'setTurn'; playerId: string }
    | { type: 'startTimer'; seconds: TurnSeconds }
    | { type: 'stopTimer' }
    /** After the decision: one thing that nobody has found. */
    | { type: 'show'; item: number }
    | { type: 'showAll' }
    /** Gives the points. */
    | { type: 'finish' }
    /** Nobody gets points. */
    | { type: 'endRound' };

type Context = RoundContext<Game>;

export function roundOf({ game, roundIndex }: Pick<Context, 'game' | 'roundIndex'>): Round {
    const round = game.rounds[roundIndex];
    if (!round) throw new RangeError(`There is no round ${roundIndex}`);
    return round;
}

const idsOf = ({ players }: Pick<Context, 'players'>) => players.map(({ id }) => id);

/** Starting can be an advantage, so it is someone else in every round. */
export function startRound(context: Context): RoundState {
    const ids = idsOf(context);
    return {
        step: 'turn',
        turn: ids[context.roundIndex % ids.length] ?? '',
        strikes: {},
        strikeLimit: resolveSettings(context.game, roundOf(context)).strikes,
        timer: null,
        solved: [],
        revealed: [],
        placed: null,
        lastStrike: null,
        timeUpAt: null,
        pointChanges: [],
    };
}

export const isOpen = ({ step }: Pick<RoundState, 'step'>) => step === 'turn' || step === 'placed';

/** The next player in the order of the tiles who is not out. */
function nextAfter({ turn, strikes, strikeLimit }: RoundState, context: Context): string {
    const ids = idsOf(context);
    const position = ids.indexOf(turn);
    const others = [...ids.slice(position + 1), ...ids.slice(0, position + 1)];
    return others.find((id) => !isOut(strikes, id, strikeLimit)) ?? turn;
}

/** Nothing is placed anymore, and the timer is not needed. */
const withTurn = (state: RoundState, turn: string): RoundState => ({
    ...state,
    step: 'turn',
    turn,
    placed: null,
    timer: null,
});

/** After every answer and strike: decides the round, or takes the decision back. */
function settle(state: RoundState, context: Context): RoundState {
    const { strikes, strikeLimit } = state;
    const isNothingLeft = rulesFor(roundOf(context)).isNothingLeft(roundOf(context), state);
    const isDecided = isNothingLeft || isLastStanding(strikes, idsOf(context), strikeLimit);
    if (isDecided) return { ...state, step: 'decided', placed: null, timer: null };
    if (state.step !== 'decided') return state;
    // What the host has shown in the meantime disappears again.
    const reopened = { ...withTurn(state, state.turn), revealed: [] };
    return isOut(strikes, state.turn, strikeLimit)
        ? withTurn(reopened, nextAfter(reopened, context))
        : reopened;
}

/** The turn only moves on if the round does. Otherwise, a strike that is taken back also brings back the turn. */
function passTurn(state: RoundState, context: Context): RoundState {
    const settled = settle(state, context);
    return settled.step === 'decided' ? settled : withTurn(settled, nextAfter(settled, context));
}

function strike(state: RoundState, playerId: string, context: Context): RoundState {
    const strikes = addStrike(state.strikes, playerId, state.strikeLimit);
    if (strikes === state.strikes || !idsOf(context).includes(playerId)) return state;
    const isTurn = isOpen(state) && playerId === state.turn;
    const struck = { ...state, strikes, lastStrike: isTurn ? playerId : null };
    return isTurn ? passTurn(struck, context) : settle(struck, context);
}

const solve = (state: RoundState, move: Move, context: Context) =>
    passTurn({ ...state, solved: [...state.solved, move], lastStrike: null }, context);

/** Who gets the points if the host finishes the round now. */
export function winnersOf(
    state: RoundState,
    context: Pick<Context, 'game' | 'roundIndex' | 'players'>,
): string[] {
    const round = roundOf(context);
    return strikeWinners({
        strikes: state.strikes,
        playerIds: idsOf(context),
        limit: state.strikeLimit,
        isNothingLeft: rulesFor(round).isNothingLeft(round, state),
        nothingLeft: resolveSettings(context.game, round).nothingLeft,
    });
}

function showAll(state: RoundState, context: Context): RoundState {
    const round = roundOf(context);
    const missing = rulesFor(round).missing(round, state);
    return missing.length === 0 ? state : { ...state, revealed: [...state.revealed, ...missing] };
}

function finish(state: RoundState, winners: readonly string[], context: Context): RoundState {
    const { points } = resolveSettings(context.game, roundOf(context));
    const change = onlyChanges(Object.fromEntries(winners.map((id) => [id, points])));
    return {
        ...showAll(state, context),
        step: 'finished',
        placed: null,
        timer: null,
        pointChanges: change ? [change] : [],
    };
}

/** When the timer runs out, or null if this has already happened. */
function timeUpOf({ timer, timeUpAt }: RoundState): number | null {
    return timer && endOfTimer(timer) !== timeUpAt ? endOfTimer(timer) : null;
}

/** Nothing happens when the time is up. It is only written to the log. */
export const nextEventAt = timeUpOf;

export function reduce(
    state: RoundState,
    event: GameEvent<PlayerAction, HostAction>,
    context: Context,
): RoundState {
    if (event.from === 'host') return reduceHost(state, event.action, context);
    const timeUpAt = timeUpOf(state);
    return timeUpAt !== null && context.now >= timeUpAt ? { ...state, timeUpAt } : state;
}

function reduceHost(state: RoundState, action: HostAction, context: Context): RoundState {
    const round = roundOf(context);
    const rules = rulesFor(round);
    const { step, placed } = state;
    if (step === 'finished') return state;
    const isPlaying = isOpen(state);

    switch (action.type) {
        case 'place': {
            const { move } = action;
            const isSame = placed?.item === move.item && placed.place === move.place;
            return isPlaying && !isSame && rules.isPossible(round, state, move)
                ? { ...state, step: 'placed', placed: move, timer: null, lastStrike: null }
                : state;
        }

        case 'takeBack':
            return step === 'placed' ? { ...state, step: 'turn', placed: null } : state;

        case 'reveal':
            if (step !== 'placed' || !placed) return state;
            return rules.isRight(round, state, placed)
                ? solve(state, placed, context)
                : strike(state, state.turn, context);

        case 'accept':
            return step === 'turn' && rules.isPossible(round, state, action.move)
                ? solve(state, action.move, context)
                : state;

        case 'strike':
            return strike(state, action.playerId, context);

        case 'takeStrike': {
            const strikes = takeStrike(state.strikes, action.playerId);
            if (strikes === state.strikes) return state;
            const taken = settle({ ...state, strikes, lastStrike: null }, context);
            return isOpen(taken) && action.playerId === state.lastStrike
                ? withTurn(taken, action.playerId)
                : taken;
        }

        case 'setTurn': {
            const { playerId } = action;
            const isPossible =
                isPlaying &&
                playerId !== state.turn &&
                idsOf(context).includes(playerId) &&
                !isOut(state.strikes, playerId, state.strikeLimit);
            return isPossible ? { ...withTurn(state, playerId), lastStrike: null } : state;
        }

        case 'startTimer':
            return step === 'turn'
                ? { ...state, timer: { since: context.now, seconds: action.seconds } }
                : state;

        case 'stopTimer':
            return state.timer ? { ...state, timer: null } : state;

        case 'show': {
            const move = rules.missing(round, state).find(({ item }) => item === action.item);
            return step === 'decided' && move ? { ...state, revealed: [...state.revealed, move] } : state;
        }

        case 'showAll':
            return step === 'decided' ? showAll(state, context) : state;

        case 'finish':
            return step === 'decided' ? finish(state, winnersOf(state, context), context) : state;

        case 'endRound':
            return isPlaying ? finish(state, [], context) : state;
    }
}

export const isFinished = ({ step }: RoundState) => step === 'finished';

/** What everyone has got in this round. */
export function totalPoints({ pointChanges }: RoundState): Points {
    return pointChanges[0] ?? {};
}

export function viewFor(state: RoundState): PlayerView {
    const { lastStrike: _last, timeUpAt: _time, pointChanges: _changes, ...visible } = state;
    return { ...visible, points: isFinished(state) ? totalPoints(state) : null };
}

/** Whether a player can get another strike, or give one back. For menus. */
export function strikeOptions({ step, strikes, strikeLimit, turn }: RoundState, playerId: string) {
    const isRunning = step !== 'finished';
    const isPlayerOut = isOut(strikes, playerId, strikeLimit);
    return {
        canGet: isRunning && !isPlayerOut,
        canLose: isRunning && strikesOf(strikes, playerId) > 0,
        canHaveTurn: isOpen({ step }) && !isPlayerOut && playerId !== turn,
    };
}
