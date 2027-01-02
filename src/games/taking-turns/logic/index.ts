import type { GameLogic } from '@/application/gameModules/gameLogic.ts';
import { createGame, createRound, findProblems, listAssets, roundLabel } from './editing.ts';
import { describeEvents } from './log.ts';
import {
    isFinished,
    nextEventAt,
    playerActionSchema,
    playerViewSchema,
    reduce,
    roundOf,
    startRound,
    viewFor,
    type HostAction,
    type PlayerAction,
    type PlayerView,
    type RoundState,
} from './round.ts';
import { gameSchema, type Game, type Round } from './schema.ts';
import { resolveSettings } from './settings.ts';

export const GAME_TYPE = 'taking-turns';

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
    roundLimits: (game, roundIndex) => {
        const { points } = resolveSettings(game, roundOf({ game, roundIndex }));
        return { maxGain: points, maxLoss: 0, rightAnswer: points };
    },
};
