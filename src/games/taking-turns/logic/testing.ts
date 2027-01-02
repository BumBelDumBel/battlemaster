import type { GameEvent, RoundContext } from '@/application/gameModules/gameLogic.ts';
import { reduce, startRound, type HostAction, type PlayerAction, type RoundState } from './round.ts';
import { gameSchema, type Game, type Round } from './schema.ts';

/** Only for tests. */

export function contextOf(round: Round, ids = ['a', 'b', 'c'], roundIndex = 0): RoundContext<Game> {
    const game: Game = {
        name: 'Test',
        winCondition: { type: 'playAll' },
        tiebreakerCount: 0,
        defaults: { kind: 'list' },
        rounds: Array.from({ length: roundIndex + 1 }, () => round),
    };
    return {
        game: gameSchema.parse(game),
        roundIndex,
        players: ids.map((id) => ({ id, connected: true })),
        now: 1000,
        roundPoints: {},
        moduleState: null,
    };
}

export const host = (action: HostAction): GameEvent<PlayerAction, HostAction> => ({ from: 'host', action });
export const play = (context: RoundContext<Game>, ...actions: HostAction[]): RoundState =>
    actions.reduce((state, action) => reduce(state, host(action), context), startRound(context));
