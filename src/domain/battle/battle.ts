import { battlePointsFor, type PointAllocation } from './pointAllocation.ts';
import { findLeaders, isDecided, maxPlayable, type Points, type WinCondition } from './winCondition.ts';

/**
 * The course of a battle as a pure state machine: games, rounds, points, win conditions and ties.
 * It knows nothing about what happens inside of a round.
 */

/** The parts of a .battle file that matter for the course of the battle. */
export interface BattleRules {
    winCondition: WinCondition;
    pointAllocation: PointAllocation;
    /** The tiebreaker game comes last, if there is one. */
    games: readonly GameRules[];
    /** How many games at the end of the list are only played if the battle is tied. */
    tiebreakerCount: number;
}

export interface GameRules {
    winCondition: WinCondition;
    /** For every regular round, how many points a single player can get at most. */
    maxRoundPoints: readonly number[];
    /** Additional rounds that are only played if there is a tie. Their index continues after the regular ones. */
    tiebreakerCount: number;
}

export interface FinishedGame {
    /** The position in the list of games. Not all games before a tiebreaker game have to be played. */
    gameIndex: number;
    winners: readonly string[];
    battlePoints: number;
    roundPoints: Points;
}

/** Several players share the first place, and the host has to decide. */
export interface Tie {
    scope: 'game' | 'battle';
    candidates: readonly string[];
}

export type BattlePhase = 'announcement' | 'intro' | 'round' | 'gameResults' | 'battleResults';

export interface Battle {
    phase: BattlePhase;
    gameIndex: number;
    roundIndex: number;
    /** The points of the current round have been given, but the host has not moved on yet. */
    roundFinished: boolean;
    battlePoints: Points;
    roundPoints: Points;
    finishedGames: readonly FinishedGame[];
    tie: Tie | null;
    /** Only filled at the end of the battle. */
    winners: readonly string[];
}

export type NextStep =
    | 'startRound'
    | 'nextRound'
    | 'startTiebreaker'
    | 'finishGame'
    | 'nextGame'
    | 'startTiebreakerGame'
    | 'finishBattle';

function zeroPoints(playerIds: readonly string[]): Points {
    return Object.fromEntries(playerIds.map((id) => [id, 0]));
}

function addPoints(points: Points, added: Points): Points {
    return Object.fromEntries(Object.entries(points).map(([id, value]) => [id, value + (added[id] ?? 0)]));
}

function rulesOfGame(battle: Battle, rules: BattleRules): GameRules {
    const game = rules.games[battle.gameIndex];
    if (!game) throw new RangeError(`There is no game ${battle.gameIndex}`);
    return game;
}

export function startBattle(playerIds: readonly string[]): Battle {
    return {
        phase: 'announcement',
        gameIndex: 0,
        roundIndex: 0,
        roundFinished: false,
        battlePoints: zeroPoints(playerIds),
        roundPoints: zeroPoints(playerIds),
        finishedGames: [],
        tie: null,
        winners: [],
    };
}

/** Leads to the intro, so that the rules can be explained before anyone sees the first question. */
export function finishAnnouncement(battle: Battle): Battle {
    return battle.phase === 'announcement' ? { ...battle, phase: 'intro' } : battle;
}

/** Gives the points of the current round. Does nothing if this has already happened. */
export function finishRound(battle: Battle, points: Points): Battle {
    if (battle.phase !== 'round' || battle.roundFinished) return battle;
    return { ...battle, roundFinished: true, roundPoints: addPoints(battle.roundPoints, points) };
}

/** The position among the tiebreaker rounds, or null in a regular round. */
export function tiebreakerIndex(battle: Battle, rules: BattleRules): number | null {
    const index = battle.roundIndex - rulesOfGame(battle, rules).maxRoundPoints.length;
    return index >= 0 ? index : null;
}

/** Null if there is no tie, or no tiebreaker round left. */
function nextTiebreaker(battle: Battle, rules: BattleRules): number | null {
    const { maxRoundPoints, tiebreakerCount } = rulesOfGame(battle, rules);
    const next = Math.max(battle.roundIndex + 1, maxRoundPoints.length);
    const isTied = findLeaders(battle.roundPoints).length > 1;
    return isTied && next < maxRoundPoints.length + tiebreakerCount ? next : null;
}

function regularGameCount({ games, tiebreakerCount }: BattleRules): number {
    return games.length - tiebreakerCount;
}

export function isTiebreakerGame(battle: Pick<Battle, 'gameIndex'>, rules: BattleRules): boolean {
    return battle.gameIndex >= regularGameCount(rules);
}

/** Null if there is no tie, or no tiebreaker game left. */
function nextTiebreakerGame(battle: Battle, rules: BattleRules): number | null {
    const next = Math.max(battle.gameIndex + 1, regularGameCount(rules));
    const isTied = findLeaders(battle.battlePoints).length > 1;
    return isTied && next < rules.games.length ? next : null;
}

function isGameDecided(battle: Battle, rules: BattleRules): boolean {
    const { winCondition, maxRoundPoints } = rulesOfGame(battle, rules);
    return isDecided(winCondition, battle.roundPoints, maxRoundPoints, battle.roundIndex + 1);
}

function isBattleDecided(battle: Battle, rules: BattleRules): boolean {
    if (isTiebreakerGame(battle, rules)) return true;
    const available = Array.from({ length: regularGameCount(rules) }, (_, index) =>
        battlePointsFor(rules.pointAllocation, index),
    );
    return isDecided(rules.winCondition, battle.battlePoints, available, battle.finishedGames.length);
}

/** What happens when the host moves on, or null if the host cannot move on right now. */
export function nextStep(battle: Battle, rules: BattleRules): NextStep | null {
    if (battle.phase === 'intro') return 'startRound';
    if (battle.phase === 'round' && battle.roundFinished) {
        const isOver = tiebreakerIndex(battle, rules) !== null || isGameDecided(battle, rules);
        if (!isOver) return 'nextRound';
        return nextTiebreaker(battle, rules) === null ? 'finishGame' : 'startTiebreaker';
    }
    if (battle.phase === 'gameResults') {
        if (!isBattleDecided(battle, rules)) return 'nextGame';
        return nextTiebreakerGame(battle, rules) === null ? 'finishBattle' : 'startTiebreakerGame';
    }
    return null;
}

/** The host moves on from the intro, from a finished round, or from the results of a game. */
export function moveOn(battle: Battle, rules: BattleRules): Battle {
    switch (nextStep(battle, rules)) {
        case 'startRound':
            return { ...battle, phase: 'round' };
        case 'nextRound':
            return { ...battle, roundIndex: battle.roundIndex + 1, roundFinished: false };
        case 'startTiebreaker':
            return {
                ...battle,
                roundIndex: nextTiebreaker(battle, rules) ?? battle.roundIndex,
                roundFinished: false,
            };
        case 'finishGame': {
            const leaders = findLeaders(battle.roundPoints);
            return leaders.length === 1
                ? finishGame(battle, rules, leaders)
                : { ...battle, tie: { scope: 'game', candidates: leaders } };
        }
        case 'nextGame':
            return startGame(battle, battle.gameIndex + 1);
        case 'startTiebreakerGame':
            return startGame(battle, nextTiebreakerGame(battle, rules) ?? battle.gameIndex);
        case 'finishBattle':
            return finishBattle(battle);
        case null:
            return battle;
    }
}

function startGame(battle: Battle, gameIndex: number): Battle {
    return {
        ...battle,
        phase: 'announcement',
        gameIndex,
        roundIndex: 0,
        roundFinished: false,
        roundPoints: zeroPoints(Object.keys(battle.roundPoints)),
    };
}

function finishGame(battle: Battle, rules: BattleRules, winners: readonly string[]): Battle {
    // Regular games might have been left out before a tiebreaker game.
    const battlePoints = battlePointsFor(rules.pointAllocation, battle.finishedGames.length);
    const { gameIndex, roundPoints } = battle;
    const finished: Battle = {
        ...battle,
        phase: 'gameResults',
        tie: null,
        battlePoints: addPoints(
            battle.battlePoints,
            Object.fromEntries(winners.map((id) => [id, battlePoints])),
        ),
        finishedGames: [...battle.finishedGames, { gameIndex, winners, battlePoints, roundPoints }],
    };
    // A tie for the win waits on the results of the game until the host finishes the battle.
    const hasWinner = findLeaders(finished.battlePoints).length === 1;
    return hasWinner && isBattleDecided(finished, rules) ? finishBattle(finished) : finished;
}

function finishBattle(battle: Battle): Battle {
    const leaders = findLeaders(battle.battlePoints);
    return leaders.length === 1
        ? { ...battle, phase: 'battleResults', tie: null, winners: leaders }
        : { ...battle, tie: { scope: 'battle', candidates: leaders } };
}

/** The host wants to decide a tie without playing the tiebreaker rounds or the tiebreaker game. */
export function skipTiebreakers(battle: Battle, rules: BattleRules): Battle {
    if (battle.tie) return battle;
    switch (nextStep(battle, rules)) {
        case 'startTiebreaker':
            return { ...battle, tie: { scope: 'game', candidates: findLeaders(battle.roundPoints) } };
        case 'startTiebreakerGame':
            return finishBattle(battle);
        default:
            return battle;
    }
}

/** The host has decided a tie, in favor of one or of all tied players. */
export function resolveTie(battle: Battle, rules: BattleRules, winners: readonly string[]): Battle {
    const { tie } = battle;
    if (!tie || winners.length === 0 || !winners.every((id) => tie.candidates.includes(id))) return battle;
    return tie.scope === 'game'
        ? finishGame(battle, rules, winners)
        : { ...battle, phase: 'battleResults', tie: null, winners };
}

/** The host goes back without a decision, e.g. to correct the points first. */
export function cancelTie(battle: Battle): Battle {
    return battle.tie ? { ...battle, tie: null } : battle;
}

export type PointKind = 'roundPoints' | 'battlePoints';

/** Points can be corrected at any time during the battle, but never fall below 0. */
export function correctPoints(battle: Battle, kind: PointKind, playerId: string, change: number): Battle {
    const current = battle[kind][playerId];
    if (current === undefined || battle.phase === 'battleResults' || battle.tie) return battle;
    const corrected = Math.max(0, current + change);
    return corrected === current ? battle : { ...battle, [kind]: { ...battle[kind], [playerId]: corrected } };
}

/** Without the tiebreaker game. */
export function gamesLeft(battle: Battle, rules: BattleRules): number {
    if (isTiebreakerGame(battle, rules)) return 0;
    const playable = maxPlayable(rules.winCondition, regularGameCount(rules));
    return Math.max(0, playable - battle.finishedGames.length);
}

/** Without the tiebreaker rounds. */
export function roundCount(battle: Battle, rules: BattleRules): number {
    const { winCondition, maxRoundPoints } = rulesOfGame(battle, rules);
    return maxPlayable(winCondition, maxRoundPoints.length);
}
