import type { GameLogic } from '@/application/gameModules/gameLogic.ts';
import { createGame, createRound, findProblems, listAssets, roundLabel, whyNotEditable } from './editing.ts';
import {
    playerActionSchema,
    playerViewSchema,
    reduce,
    roundResult,
    startRound,
    viewFor,
    type HostAction,
    type PlayerAction,
    type PlayerView,
    type RoundState,
} from './round.ts';
import { gameSchema, type Game, type Round } from './schema.ts';

export const GAME_TYPE = 'simple-question-answer';

export const logic: GameLogic<Game, Round, RoundState, PlayerAction, HostAction, PlayerView> = {
    type: GAME_TYPE,

    gameSchema,
    createGame,
    createRound,
    getRounds: (game) => game.rounds,
    withRounds: (game, rounds) => ({ ...game, rounds: [...rounds] }),
    roundLabel,
    findProblems,
    whyNotEditable,
    listAssets,

    startRound,
    playerActionSchema,
    reduce,
    playerViewSchema,
    viewFor,
    roundResult,
    maxRoundPoints: () => 1,
};
