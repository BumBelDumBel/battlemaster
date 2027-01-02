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

/** What can happen to the points of a single player in a round. Infinity if there is no limit. */
export interface RoundLimits {
    maxGain: number;
    maxLoss: number;
    /** The most points for a single right answer. */
    rightAnswer: number;
}

export interface GameRules {
    winCondition: WinCondition;
    /** The regular rounds. */
    rounds: readonly RoundLimits[];
    /** Additional rounds that are only played if there is a tie. Their index continues after the regular ones. */
    tiebreakers: readonly RoundLimits[];
    /** Whether round points can fall below 0. */
    negativePoints: boolean;
    /**
     * Regular and tiebreaker rounds that cannot be played anymore, e.g. because nothing is left for them. They are
     * skipped, as if they did not exist. This can change after every round, and only says something about later ones.
     */
    unplayable?: readonly number[];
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
    /** The rounds of the current game that were skipped on the way to the current one, see `GameRules`. */
    skippedRounds: readonly number[];
    battlePoints: Points;
    roundPoints: Points;
    /** What the current round has started with, including corrections. It starts again from here if it is interrupted. */
    pointsBeforeRound: Points;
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

/** Losing points stops at the minimum. */
function addPoints(points: Points, added: Points, minimum = 0): Points {
    return Object.fromEntries(
        Object.entries(points).map(([id, value]) => [id, Math.max(minimum, value + (added[id] ?? 0))]),
    );
}

function minimumOf(negativePoints: boolean): number {
    return negativePoints ? -Infinity : 0;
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
        skippedRounds: [],
        battlePoints: zeroPoints(playerIds),
        roundPoints: zeroPoints(playerIds),
        pointsBeforeRound: zeroPoints(playerIds),
        finishedGames: [],
        tie: null,
        winners: [],
    };
}

/** Leads to the intro, so that the rules can be explained before anyone sees the first question. */
export function finishAnnouncement(battle: Battle): Battle {
    return battle.phase === 'announcement' ? { ...battle, phase: 'intro' } : battle;
}

/** Changes the points while a round is going on. */
export function givePoints(battle: Battle, points: Points, negativePoints = false): Battle {
    if (battle.phase !== 'round' || battle.roundFinished) return battle;
    return { ...battle, roundPoints: addPoints(battle.roundPoints, points, minimumOf(negativePoints)) };
}

/** Ends the current round and gives the last points. Does nothing if this has already happened. */
export function finishRound(battle: Battle, points: Points = {}, negativePoints = false): Battle {
    if (battle.phase !== 'round' || battle.roundFinished) return battle;
    return { ...givePoints(battle, points, negativePoints), roundFinished: true };
}

/** The position among the tiebreaker rounds, or null in a regular round. */
export function tiebreakerIndex(battle: Battle, rules: BattleRules): number | null {
    const index = battle.roundIndex - rulesOfGame(battle, rules).rounds.length;
    return index >= 0 ? index : null;
}

/** All regular rounds of the game that were or will be played, if it is not decided before. */
function courseOf(battle: Battle, rules: BattleRules): number[] {
    const { rounds, unplayable = [] } = rulesOfGame(battle, rules);
    return [...rounds.keys()].filter((index) =>
        index <= battle.roundIndex ? !battle.skippedRounds.includes(index) : !unplayable.includes(index),
    );
}

/** How many regular rounds have been played, including the current one. */
const countPlayed = (battle: Battle, course: readonly number[]) =>
    course.filter((index) => index <= battle.roundIndex).length;

/** Null if there is no tie, or no tiebreaker round left. */
function nextTiebreaker(battle: Battle, rules: BattleRules): number | null {
    const { rounds, tiebreakers, unplayable = [] } = rulesOfGame(battle, rules);
    const isTied = findLeaders(battle.roundPoints).length > 1;
    const next = [...tiebreakers.keys()]
        .map((position) => rounds.length + position)
        .find((index) => index > battle.roundIndex && !unplayable.includes(index));
    return isTied && next !== undefined ? next : null;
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

/** Whether the game is over after the current round, if the points are like this. */
function isGameDecided(battle: Battle, rules: BattleRules, points = battle.roundPoints): boolean {
    if (tiebreakerIndex(battle, rules) !== null) return true;
    const { winCondition, rounds } = rulesOfGame(battle, rules);
    const course = courseOf(battle, rules);
    const limits = course.flatMap((index) => rounds[index] ?? []);
    return isDecided(
        winCondition,
        points,
        limits.map(({ maxGain }) => maxGain),
        countPlayed(battle, course),
        limits.map(({ maxLoss }) => maxLoss),
    );
}

function isBattleDecided(
    battle: Battle,
    rules: BattleRules,
    points = battle.battlePoints,
    played = battle.finishedGames.length,
): boolean {
    if (isTiebreakerGame(battle, rules)) return true;
    const available = Array.from({ length: regularGameCount(rules) }, (_, index) =>
        battlePointsFor(rules.pointAllocation, index),
    );
    return isDecided(rules.winCondition, points, available, played);
}

/** What happens when the host moves on, or null if the host cannot move on right now. */
export function nextStep(battle: Battle, rules: BattleRules): NextStep | null {
    if (battle.phase === 'intro') return 'startRound';
    if (battle.phase === 'round' && battle.roundFinished) {
        if (!isGameDecided(battle, rules)) return 'nextRound';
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
            return { ...battle, phase: 'round', pointsBeforeRound: battle.roundPoints };
        case 'nextRound':
            return startNextRound(
                battle,
                rules,
                courseOf(battle, rules).find((index) => index > battle.roundIndex),
            );
        case 'startTiebreaker':
            return startNextRound(battle, rules, nextTiebreaker(battle, rules) ?? undefined);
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

function startNextRound(battle: Battle, rules: BattleRules, next?: number): Battle {
    const roundIndex = next ?? battle.roundIndex + 1;
    // Regular rounds before a tiebreaker round can also be left out because the game was decided.
    const isBetween = (index: number) => index > battle.roundIndex && index < roundIndex;
    const skipped = (rulesOfGame(battle, rules).unplayable ?? []).filter(isBetween);
    return {
        ...battle,
        roundIndex,
        roundFinished: false,
        skippedRounds: [...battle.skippedRounds, ...skipped],
        pointsBeforeRound: battle.roundPoints,
    };
}

function startGame(battle: Battle, gameIndex: number): Battle {
    const roundPoints = zeroPoints(Object.keys(battle.roundPoints));
    return {
        ...battle,
        phase: 'announcement',
        gameIndex,
        roundIndex: 0,
        roundFinished: false,
        skippedRounds: [],
        roundPoints,
        pointsBeforeRound: roundPoints,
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

/** Points can be corrected at any time during the battle. Only round points can fall below 0, if allowed. */
export function correctPoints(
    battle: Battle,
    kind: PointKind,
    playerId: string,
    change: number,
    negativePoints = false,
): Battle {
    const current = battle[kind][playerId];
    if (current === undefined || battle.phase === 'battleResults' || battle.tie) return battle;
    const minimum = minimumOf(negativePoints && kind === 'roundPoints');
    const corrected = addPoints(battle[kind], { [playerId]: change }, minimum);
    if (corrected[playerId] === current) return battle;
    return kind === 'battlePoints'
        ? { ...battle, battlePoints: corrected }
        : {
              ...battle,
              roundPoints: corrected,
              pointsBeforeRound: addPoints(battle.pointsBeforeRound, { [playerId]: change }, minimum),
          };
}

/**
 * Everyone who could win with a right answer in the current round, or by winning the game that is about to
 * start, if nobody else gets anything. Winning means that it is over, and nobody else has as many points.
 */
export function matchPoints(battle: Battle, rules: BattleRules): string[] {
    if (battle.phase === 'announcement' || battle.phase === 'intro') {
        const worth = battlePointsFor(rules.pointAllocation, battle.finishedGames.length);
        return whoCouldWin(battle.battlePoints, worth, rules.winCondition, (points) =>
            isBattleDecided(battle, rules, points, battle.finishedGames.length + 1),
        );
    }
    if (battle.phase !== 'round' || battle.roundFinished) return [];
    const { winCondition, rounds, tiebreakers } = rulesOfGame(battle, rules);
    const { rightAnswer } = [...rounds, ...tiebreakers][battle.roundIndex] ?? { rightAnswer: 0 };
    return whoCouldWin(battle.roundPoints, rightAnswer, winCondition, (points) =>
        isGameDecided(battle, rules, points),
    );
}

function whoCouldWin(
    points: Points,
    gain: number,
    condition: WinCondition,
    isOver: (points: Points) => boolean,
): string[] {
    const ids = Object.keys(points);
    return ids.filter((id) => {
        const own = (points[id] ?? 0) + gain;
        const next = { ...points, [id]: own };
        // Someone playing alone always wins in the end, so only reaching a target is worth mentioning.
        if (ids.length === 1 && !(condition.type === 'firstToReach' && own >= condition.value)) {
            return false;
        }
        const leaders = findLeaders(next);
        return leaders.length === 1 && leaders[0] === id && isOver(next);
    });
}

/** Without the tiebreaker game. */
export function gamesLeft(battle: Battle, rules: BattleRules): number {
    if (isTiebreakerGame(battle, rules)) return 0;
    const playable = maxPlayable(rules.winCondition, regularGameCount(rules));
    return Math.max(0, playable - battle.finishedGames.length);
}

/** Without the tiebreaker rounds, and without all that are skipped. */
export function roundCount(battle: Battle, rules: BattleRules): number {
    return maxPlayable(rulesOfGame(battle, rules).winCondition, courseOf(battle, rules).length);
}

/** Which one of them is played at the moment, starting with 1. */
export function roundNumber(battle: Battle, rules: BattleRules): number {
    return countPlayed(battle, courseOf(battle, rules));
}
