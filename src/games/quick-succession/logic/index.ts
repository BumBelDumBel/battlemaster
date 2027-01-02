import type { GameLogic } from '@/application/gameModules/gameLogic.ts';
import { playerActionSchema, type HostAction, type PlayerAction } from './actions.ts';
import { createGame, createRound, findProblems, listAssets, roundLabel } from './editing.ts';
import { describeEvents } from './log.ts';
import {
    isFinished,
    moduleStateAfter,
    nextEventAt,
    playerViewSchema,
    reduce,
    roundLimits,
    startRound,
    viewFor,
    type PlayerView,
    type RoundState,
} from './round.ts';
import { canPlayRound } from './pool.ts';
import { gameSchema, type Game, type Round } from './schema.ts';

export const GAME_TYPE = 'quick-succession';

export const logic: GameLogic<Game, Round, RoundState, PlayerAction, HostAction, PlayerView> = {
    type: GAME_TYPE,

    gameSchema,
    createGame,
    createRound,
    getRounds: (game) => game.rounds,
    withRounds: (game, rounds) => ({ ...game, rounds: [...rounds] }),
    roundLabel,
    findProblems,
    listAssets,

    startRound,
    playerActionSchema,
    reduce,
    playerViewSchema,
    viewFor,
    pointChanges: ({ pointChanges }) => pointChanges,
    isFinished,
    describeEvents,
    nextEventAt,
    moduleStateAfter,
    canPlayRound,
    roundLimits,
};
