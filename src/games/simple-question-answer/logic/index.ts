import type { GameLogic } from '@/application/gameModules/gameLogic.ts';
import { createGame, createRound, findProblems, listAssets, roundLabel, whyNotEditable } from './editing.ts';
import { limitsOf } from './judging.ts';
import { describeEvents } from './log.ts';
import {
    isFinished,
    nextEventAt,
    playerActionSchema,
    playerViewSchema,
    reduce,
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
    pointChanges: ({ pointChanges }) => pointChanges,
    isFinished,
    describeEvents,
    nextEventAt,
    roundLimits: (game, roundIndex, playerCount) => {
        const round = game.rounds[roundIndex];
        if (!round) throw new RangeError(`There is no round ${roundIndex}`);
        return limitsOf(game, round, playerCount);
    },
};
