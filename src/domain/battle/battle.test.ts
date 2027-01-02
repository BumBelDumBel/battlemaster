import { describe, expect, it } from 'vitest';
import {
    cancelTie,
    correctPoints,
    finishAnnouncement,
    finishRound,
    givePoints,
    gamesLeft,
    isTiebreakerGame,
    matchPoints,
    moveOn,
    nextStep,
    resolveTie,
    roundCount,
    roundNumber,
    skipTiebreakers,
    startBattle,
    tiebreakerIndex,
    type Battle,
    type BattleRules,
    type RoundLimits,
} from './battle.ts';
import { createJoinCode, readJoinCode } from './joinCode.ts';
import { isDecided, isMoreThanExists, isUnreachable, type WinCondition } from './winCondition.ts';

const playAll: WinCondition = { type: 'playAll' };
/** Rounds with one point for a right answer. */
const simple = (count: number) =>
    Array.from({ length: count }, () => ({ maxGain: 1, maxLoss: 0, rightAnswer: 1 }));
const ones = (count: number) => Array.from({ length: count }, () => 1);

function rules(games: number, rounds: number, changes: Partial<BattleRules> = {}): BattleRules {
    return {
        winCondition: playAll,
        pointAllocation: 'constant',
        tiebreakerCount: 0,
        games: Array.from({ length: games }, () => ({
            winCondition: playAll,
            rounds: simple(rounds),
            tiebreakers: [],
            negativePoints: false,
        })),
        ...changes,
    };
}

/** Plays one game with one round, which is won by the given players. */
function playGame(battle: Battle, battleRules: BattleRules, ...winners: string[]): Battle {
    const points = Object.fromEntries(winners.map((id) => [id, 1]));
    const firstRound = moveOn(finishAnnouncement(battle), battleRules);
    return moveOn(finishRound(firstRound, points), battleRules);
}

describe('win conditions', () => {
    it('firstToReach ends when someone has enough points', () => {
        const condition: WinCondition = { type: 'firstToReach', value: 3 };
        expect(isDecided(condition, { a: 2, b: 0 }, ones(9), 2)).toBe(false);
        expect(isDecided(condition, { a: 3, b: 0 }, ones(9), 3)).toBe(true);
        expect(isDecided(condition, { a: 4, b: 3 }, ones(9), 7)).toBe(true);
    });

    it('firstToReach ends when there is nothing left to play', () => {
        expect(isDecided({ type: 'firstToReach', value: 9 }, { a: 1, b: 0 }, ones(2), 2)).toBe(true);
    });

    it('bestOf ends after the given number', () => {
        expect(isDecided({ type: 'bestOf', value: 3 }, { a: 1, b: 1 }, ones(9), 2)).toBe(false);
        expect(isDecided({ type: 'bestOf', value: 3 }, { a: 1, b: 1 }, ones(9), 3)).toBe(true);
    });

    it('bestOf ends early once nobody can catch up or tie', () => {
        const condition: WinCondition = { type: 'bestOf', value: 5 };
        expect(isDecided(condition, { a: 2, b: 0 }, ones(9), 3)).toBe(false); // b could still tie
        expect(isDecided(condition, { a: 3, b: 0 }, ones(9), 3)).toBe(true);
        expect(isDecided(condition, { a: 3, b: 0, c: 1 }, ones(9), 3)).toBe(false); // c could still tie
    });

    it('bestOf only counts what exists', () => {
        expect(isDecided({ type: 'bestOf', value: 9 }, { a: 2, b: 0 }, ones(3), 2)).toBe(true);
    });

    it('bestOf counts later games with their higher value', () => {
        const condition: WinCondition = { type: 'bestOf', value: 4 };
        expect(isDecided(condition, { a: 3, b: 0 }, [1, 2, 3, 4], 2)).toBe(false);
        expect(isDecided(condition, { a: 6, b: 0 }, [1, 2, 3, 4], 3)).toBe(true);
        expect(isDecided(condition, { a: 5, b: 1 }, [1, 2, 3, 4], 3)).toBe(false); // b could still tie
    });

    it('bestOf plays everything for a single player', () => {
        expect(isDecided({ type: 'bestOf', value: 3 }, { a: 1 }, ones(3), 1)).toBe(false);
    });

    it('playAll never ends early', () => {
        expect(isDecided(playAll, { a: 8, b: 0 }, ones(9), 8)).toBe(false);
        expect(isDecided(playAll, { a: 8, b: 0 }, ones(9), 9)).toBe(true);
    });

    it('recognizes values that cannot be reached', () => {
        expect(isUnreachable({ type: 'firstToReach', value: 4 }, ones(3))).toBe(true);
        expect(isUnreachable({ type: 'firstToReach', value: 6 }, [1, 2, 3])).toBe(false);
        expect(isUnreachable({ type: 'bestOf', value: 4 }, ones(3))).toBe(false);
        expect(isMoreThanExists({ type: 'bestOf', value: 4 }, 3)).toBe(true);
        expect(isMoreThanExists({ type: 'bestOf', value: 3 }, 3)).toBe(false);
    });
});

describe('course of a battle', () => {
    it('goes through rounds and games up to the results', () => {
        const twoGames = rules(2, 2);
        let battle = startBattle(['a', 'b']);
        expect(battle.phase).toBe('announcement');
        expect(nextStep(battle, twoGames)).toBeNull();

        battle = finishAnnouncement(battle);
        expect(battle.phase).toBe('intro');
        expect(finishRound(battle, { a: 1 })).toBe(battle); // nothing is played yet
        expect(nextStep(battle, twoGames)).toBe('startRound');
        battle = moveOn(battle, twoGames);
        expect(battle).toMatchObject({ phase: 'round', roundIndex: 0 });
        expect(moveOn(battle, twoGames)).toBe(battle); // the round is not finished yet
        battle = finishRound(battle, { a: 1 });
        expect(finishRound(battle, { a: 1 })).toBe(battle); // points are only given once
        expect(nextStep(battle, twoGames)).toBe('nextRound');
        battle = moveOn(battle, twoGames);
        expect(battle).toMatchObject({ phase: 'round', roundIndex: 1, roundFinished: false });

        battle = finishRound(battle, { a: 1 });
        expect(nextStep(battle, twoGames)).toBe('finishGame');
        battle = moveOn(battle, twoGames);
        expect(battle).toMatchObject({
            phase: 'gameResults',
            battlePoints: { a: 1, b: 0 },
            finishedGames: [{ winners: ['a'], battlePoints: 1, roundPoints: { a: 2, b: 0 } }],
        });
        expect(gamesLeft(battle, twoGames)).toBe(1);

        battle = moveOn(battle, twoGames);
        expect(battle).toMatchObject({ phase: 'announcement', gameIndex: 1, roundPoints: { a: 0, b: 0 } });
    });

    it('shows the final results directly after the last game', () => {
        const oneGame = rules(1, 1);
        const battle = playGame(startBattle(['a', 'b']), oneGame, 'b');
        expect(battle).toMatchObject({ phase: 'battleResults', winners: ['b'] });
    });

    it('gives more points for later games with linear allocation', () => {
        const linear = rules(3, 1, { pointAllocation: 'linear' });
        let battle = playGame(startBattle(['a', 'b']), linear, 'a');
        battle = playGame(moveOn(battle, linear), linear, 'a');
        expect(battle.battlePoints).toEqual({ a: 3, b: 0 });
        battle = playGame(moveOn(battle, linear), linear, 'b');
        // The host gets to see the results of the last game before having to decide.
        expect(battle).toMatchObject({ phase: 'gameResults', battlePoints: { a: 3, b: 3 }, tie: null });
        expect(nextStep(battle, linear)).toBe('finishBattle');
        battle = moveOn(battle, linear);
        expect(battle).toMatchObject({ phase: 'gameResults', tie: { scope: 'battle' } });
        expect(cancelTie(battle)).toMatchObject({ phase: 'gameResults', tie: null });
    });

    it('lets one tied player win the game', () => {
        const oneRound = rules(2, 1);
        const tied = playGame(startBattle(['a', 'b', 'c']), oneRound, 'a', 'b');
        expect(tied).toMatchObject({ phase: 'round', tie: { scope: 'game', candidates: ['a', 'b'] } });
        expect(resolveTie(tied, oneRound, ['c'])).toBe(tied);
        expect(resolveTie(tied, oneRound, ['b']).battlePoints).toEqual({ a: 0, b: 1, c: 0 });
    });

    it('gives all tied players the full battle points', () => {
        const oneRound = rules(2, 1, { pointAllocation: 'linear' });
        let battle = resolveTie(playGame(startBattle(['a', 'b']), oneRound), oneRound, ['a', 'b']);
        expect(battle.battlePoints).toEqual({ a: 1, b: 1 });
        battle = playGame(moveOn(battle, oneRound), oneRound, 'a', 'b');
        battle = resolveTie(battle, oneRound, ['a', 'b']);
        expect(battle).toMatchObject({ phase: 'gameResults', battlePoints: { a: 3, b: 3 }, tie: null });
        battle = moveOn(battle, oneRound);
        expect(battle.tie).toMatchObject({ scope: 'battle' });
        expect(resolveTie(battle, oneRound, ['a', 'b'])).toMatchObject({
            phase: 'battleResults',
            winners: ['a', 'b'],
        });
    });

    describe('with tiebreaker rounds', () => {
        const withTiebreakers = (
            regular: number,
            tiebreakerCount: number,
            winCondition: WinCondition = { type: 'playAll' },
        ) =>
            rules(2, regular, {
                games: [1, 2].map(() => ({
                    winCondition,
                    rounds: simple(regular),
                    tiebreakers: simple(tiebreakerCount),
                    negativePoints: false,
                })),
            });
        const finish = (battle: Battle, ...winners: string[]) =>
            finishRound(battle, Object.fromEntries(winners.map((id) => [id, 1])));
        const start = (battleRules: BattleRules, ...ids: string[]) =>
            moveOn(finishAnnouncement(startBattle(ids)), battleRules);

        it('plays them until someone is alone in first place', () => {
            const two = withTiebreakers(1, 2);
            let battle = finish(start(two, 'a', 'b', 'c'), 'a', 'b');
            expect(nextStep(battle, two)).toBe('startTiebreaker');
            battle = moveOn(battle, two);
            expect(battle).toMatchObject({ phase: 'round', roundIndex: 1, roundFinished: false, tie: null });
            expect(tiebreakerIndex(battle, two)).toBe(0);
            expect(roundCount(battle, two)).toBe(1);
            // Someone who was not tied can catch up, and even win.
            battle = moveOn(finish(battle, 'c'), two);
            expect(tiebreakerIndex(battle, two)).toBe(1);
            battle = finish(battle, 'c');
            expect(nextStep(battle, two)).toBe('finishGame');
            expect(moveOn(battle, two)).toMatchObject({ finishedGames: [{ winners: ['c'] }] });
        });

        it('skips them without a tie, and asks the host if none is left', () => {
            const one = withTiebreakers(1, 1);
            expect(nextStep(finish(start(one, 'a', 'b'), 'a'), one)).toBe('finishGame');
            let battle = moveOn(finish(start(one, 'a', 'b')), one);
            battle = moveOn(finish(battle), one);
            expect(battle.tie).toEqual({ scope: 'game', candidates: ['a', 'b'] });
        });

        it('leaves out regular rounds that are not needed anymore', () => {
            const firstToOne = withTiebreakers(5, 1, { type: 'firstToReach', value: 1 });
            const battle = moveOn(finish(start(firstToOne, 'a', 'b'), 'a', 'b'), firstToOne);
            expect(battle.roundIndex).toBe(5);
        });

        it('lets the host decide directly, or correct the points', () => {
            const one = withTiebreakers(1, 1);
            const tied = finish(start(one, 'a', 'b'));
            const asked = skipTiebreakers(tied, one);
            expect(asked.tie).toEqual({ scope: 'game', candidates: ['a', 'b'] });
            expect(nextStep(cancelTie(asked), one)).toBe('startTiebreaker');
            const corrected = correctPoints(tied, 'roundPoints', 'a', 1);
            expect(nextStep(corrected, one)).toBe('finishGame');
            expect(skipTiebreakers(corrected, one)).toBe(corrected);
        });
    });

    describe('with a tiebreaker game', () => {
        const three = rules(3, 1, { tiebreakerCount: 1, pointAllocation: 'linear' });
        const ids = ['a', 'b', 'c'];

        it('is skipped if there is a winner', () => {
            let battle = moveOn(playGame(startBattle(ids), three, 'a'), three);
            expect(gamesLeft(battle, three)).toBe(1);
            battle = playGame(battle, three, 'a');
            expect(battle).toMatchObject({ phase: 'battleResults', winners: ['a'] });
        });

        it('is played after a tie, and counts like any other game', () => {
            let battle = resolveTie(playGame(startBattle(ids), three, 'a', 'b'), three, ['a', 'b']);
            battle = playGame(moveOn(battle, three), three, 'a', 'b');
            battle = resolveTie(battle, three, ['a', 'b']);
            expect(battle).toMatchObject({ phase: 'gameResults', battlePoints: { a: 3, b: 3, c: 0 } });
            expect(nextStep(battle, three)).toBe('startTiebreakerGame');
            battle = moveOn(battle, three);
            expect(battle).toMatchObject({ phase: 'announcement', gameIndex: 2, roundPoints: { a: 0 } });
            expect(isTiebreakerGame(battle, three)).toBe(true);
            expect(gamesLeft(battle, three)).toBe(0);
            expect(playGame(battle, three, 'b')).toMatchObject({
                phase: 'battleResults',
                winners: ['b'],
                battlePoints: { b: 6 },
            });
            // Someone who was not tied can catch up. Then the host decides, as there is no other game left.
            const caughtUp = playGame(battle, three, 'c');
            expect(caughtUp).toMatchObject({ phase: 'gameResults', battlePoints: { a: 3, b: 3, c: 3 } });
            expect(nextStep(caughtUp, three)).toBe('finishBattle');
            expect(moveOn(caughtUp, three).tie).toEqual({ scope: 'battle', candidates: ids });
        });

        it('leaves out regular games that are not needed anymore', () => {
            const firstToOne = rules(4, 1, {
                tiebreakerCount: 1,
                pointAllocation: 'linear',
                winCondition: { type: 'firstToReach', value: 1 },
            });
            let battle = playGame(startBattle(ids), firstToOne, 'a', 'b');
            battle = moveOn(resolveTie(battle, firstToOne, ['a', 'b']), firstToOne);
            expect(battle.gameIndex).toBe(3);
            battle = playGame(battle, firstToOne, 'a');
            // It is the second game that was played.
            expect(battle.finishedGames.at(-1)).toMatchObject({ gameIndex: 3, battlePoints: 2 });
        });

        it('lets the host decide directly', () => {
            const two = rules(2, 1, { tiebreakerCount: 1 });
            const tied = resolveTie(playGame(startBattle(ids), two, 'a', 'b'), two, ['a', 'b']);
            const asked = skipTiebreakers(tied, two);
            expect(asked.tie).toEqual({ scope: 'battle', candidates: ['a', 'b'] });
            expect(nextStep(cancelTie(asked), two)).toBe('startTiebreakerGame');
            expect(resolveTie(asked, two, ['b'])).toMatchObject({ phase: 'battleResults', winners: ['b'] });
            const corrected = correctPoints(tied, 'battlePoints', 'a', 1);
            expect(nextStep(corrected, two)).toBe('finishBattle');
        });
    });

    it('allows a correction instead of deciding a tie', () => {
        const oneRound = rules(2, 1);
        const tied = playGame(startBattle(['a', 'b']), oneRound, 'a', 'b');
        const corrected = correctPoints(cancelTie(tied), 'roundPoints', 'a', 1);
        expect(moveOn(corrected, oneRound)).toMatchObject({ phase: 'gameResults', battlePoints: { a: 1 } });
    });

    it('counts corrections before moving on, but never goes below 0', () => {
        const firstToTwo = rules(3, 1, { winCondition: { type: 'firstToReach', value: 2 } });
        let battle = playGame(startBattle(['a', 'b']), firstToTwo, 'a');
        expect(correctPoints(battle, 'battlePoints', 'b', -1)).toBe(battle);
        expect(nextStep(battle, firstToTwo)).toBe('nextGame');
        battle = correctPoints(battle, 'battlePoints', 'a', 1);
        expect(nextStep(battle, firstToTwo)).toBe('finishBattle');
        expect(moveOn(battle, firstToTwo)).toMatchObject({ phase: 'battleResults', winners: ['a'] });
    });

    it('knows how many rounds are played at most', () => {
        const bestOf = rules(1, 9);
        const battle = startBattle(['a']);
        expect(roundCount(battle, bestOf)).toBe(9);
        const [game] = bestOf.games;
        const limited = {
            ...bestOf,
            games: [{ ...game!, winCondition: { type: 'bestOf', value: 5 } as const }],
        };
        expect(roundCount(battle, limited)).toBe(5);
    });
});

describe('join code', () => {
    it('avoids characters that are easily confused', () => {
        let counter = 0;
        const codes = Array.from({ length: 50 }, () => createJoinCode((limit) => counter++ % limit)).join('');
        expect(codes).toMatch(/^[2-9A-HJKMNP-Z]+$/);
    });

    it('ignores case and spaces when reading', () => {
        expect(readJoinCode(' k7r x2p ')).toBe('K7RX2P');
        expect(readJoinCode('K7RX2')).toBeNull();
        expect(readJoinCode('K7RX20')).toBeNull();
    });
});

describe('points during a round', () => {
    const game = (changes: Partial<BattleRules['games'][number]> = {}) =>
        rules(1, 3, {
            games: [
                {
                    winCondition: playAll,
                    rounds: simple(3),
                    tiebreakers: [],
                    negativePoints: false,
                    ...changes,
                },
            ],
        });
    const inRound = (battleRules: BattleRules, ...ids: string[]) =>
        moveOn(finishAnnouncement(startBattle(ids)), battleRules);

    it('stop at 0 with every single deduction, unless they can be negative', () => {
        const battle = inRound(game(), 'a', 'b');
        const limited = givePoints(givePoints(battle, { a: -2 }), { a: 1 });
        expect(limited).toMatchObject({ roundFinished: false, roundPoints: { a: 1, b: 0 } });
        const negative = givePoints(givePoints(battle, { a: -2 }, true), { a: 1 }, true);
        expect(negative.roundPoints).toEqual({ a: -1, b: 0 });
        expect(correctPoints(negative, 'roundPoints', 'a', -1, true).roundPoints.a).toBe(-2);
        expect(correctPoints(negative, 'battlePoints', 'a', -1, true)).toBe(negative);
    });

    it('remember what the round has started with, including corrections', () => {
        const first = finishRound(inRound(game(), 'a', 'b'), { a: 2 });
        const second = givePoints(moveOn(first, game()), { a: 3 });
        const corrected = correctPoints(second, 'roundPoints', 'b', 1);
        expect(corrected).toMatchObject({ roundPoints: { a: 5, b: 1 }, pointsBeforeRound: { a: 2, b: 1 } });
    });

    it('do not end a bestOf early as long as anything can happen', () => {
        const decided = (limits: Partial<RoundLimits>) => {
            const last = { maxGain: 1, maxLoss: 0, rightAnswer: 1, ...limits };
            const rounds = [...simple(2), last];
            const battleRules = game({ winCondition: { type: 'bestOf', value: 3 }, rounds });
            let battle = finishRound(inRound(battleRules, 'a', 'b'), { a: 1 });
            battle = finishRound(moveOn(battle, battleRules), { a: 1 });
            return nextStep(battle, battleRules) === 'finishGame';
        };
        expect(decided({})).toBe(true);
        expect(decided({ maxGain: 2 })).toBe(false);
        expect(decided({ maxGain: Infinity })).toBe(false);
        expect(decided({ maxLoss: 1 })).toBe(false);
    });
});

describe('match point', () => {
    const inRound = (winCondition: WinCondition, points: Record<string, number>, rounds = simple(3)) => {
        const battleRules = rules(2, 0, {
            games: [{ winCondition, rounds, tiebreakers: simple(1), negativePoints: false }],
        });
        const battle = moveOn(finishAnnouncement(startBattle(Object.keys(points))), battleRules);
        return { battle: givePoints(battle, points), battleRules };
    };
    const of = (...args: Parameters<typeof inRound>) => {
        const { battle, battleRules } = inRound(...args);
        return matchPoints(battle, battleRules);
    };

    it('depends on how much a right answer gives', () => {
        const condition: WinCondition = { type: 'firstToReach', value: 5 };
        expect(of(condition, { a: 4, b: 3 })).toEqual(['a']);
        const two = [{ maxGain: 2, maxLoss: 0, rightAnswer: 2 }, ...simple(2)];
        expect(of(condition, { a: 4, b: 3, c: 2 }, two)).toEqual(['a', 'b']);
    });

    it('needs the player to be alone in first place', () => {
        expect(of({ type: 'firstToReach', value: 5 }, { a: 4, b: 5 })).toEqual(['b']);
    });

    it('exists for the other win conditions', () => {
        expect(of(playAll, { a: 9, b: 0 })).toEqual([]);
        expect(of(playAll, { a: 1, b: 1, c: 0 }, simple(1))).toEqual(['a', 'b']);
        expect(of({ type: 'bestOf', value: 3 }, { a: 2, b: 0 })).toEqual(['a']);
    });

    it('is only shown for a single player if there is a target', () => {
        expect(of(playAll, { a: 0 }, simple(1))).toEqual([]);
        expect(of({ type: 'firstToReach', value: 2 }, { a: 1 })).toEqual(['a']);
        expect(of({ type: 'firstToReach', value: 3 }, { a: 1 }, simple(1))).toEqual([]);
    });

    it('ends with the round, and also exists in tiebreakers', () => {
        const { battle, battleRules } = inRound(playAll, { a: 1, b: 1, c: 0 }, simple(1));
        const finished = finishRound(battle);
        expect(matchPoints(finished, battleRules)).toEqual([]);
        expect(matchPoints(moveOn(finished, battleRules), battleRules)).toEqual(['a', 'b']);
    });

    it('of the battle is shown before a game', () => {
        const battleRules = rules(3, 1, { winCondition: { type: 'firstToReach', value: 2 } });
        const start = startBattle(['a', 'b']);
        expect(matchPoints(start, battleRules)).toEqual([]);
        const next = moveOn(playGame(start, battleRules, 'a'), battleRules);
        expect(next.phase).toBe('announcement');
        expect(matchPoints(next, battleRules)).toEqual(['a']);
        expect(matchPoints(finishAnnouncement(next), battleRules)).toEqual(['a']);
    });
});

describe('rounds that cannot be played', () => {
    const gameRules = (unplayable: number[], changes: Partial<BattleRules['games'][number]> = {}) => {
        const all = rules(1, 4);
        return { ...all, games: all.games.map((game) => ({ ...game, unplayable, ...changes })) };
    };
    const firstRound = (battleRules: BattleRules) =>
        moveOn(finishAnnouncement(startBattle(['a', 'b'])), battleRules);

    it('are skipped and do not count', () => {
        const all = gameRules([]);
        const finished = finishRound(firstRound(all), { a: 1 });
        const left = gameRules([1, 2]);
        expect(roundCount(finished, left)).toBe(2);
        const next = moveOn(finished, left);
        expect(next).toMatchObject({ roundIndex: 3, skippedRounds: [1, 2], phase: 'round' });
        expect(roundNumber(next, left)).toBe(2);
        // It does not matter anymore whether earlier rounds could be played again.
        expect(roundNumber(next, gameRules([0, 1, 2]))).toBe(2);
        expect(nextStep(finishRound(next), left)).toBe('finishGame');
    });

    it('end the game if nothing else is left', () => {
        const finished = finishRound(firstRound(gameRules([])), { a: 1 });
        expect(nextStep(finished, gameRules([1, 2, 3]))).toBe('finishGame');
        expect(moveOn(finished, gameRules([1, 2, 3])).finishedGames).toMatchObject([{ winners: ['a'] }]);
    });

    it('do not count for the end of a bestOf game', () => {
        const winCondition: WinCondition = { type: 'bestOf', value: 3 };
        const finished = finishRound(firstRound(gameRules([], { winCondition })), { a: 1 });
        // Two more rounds are possible, so the other player can still win.
        expect(nextStep(finished, gameRules([1], { winCondition }))).toBe('nextRound');
        expect(roundCount(finished, gameRules([1, 2], { winCondition }))).toBe(2);
        expect(nextStep(finished, gameRules([1, 2, 3], { winCondition }))).toBe('finishGame');
        const second = finishRound(moveOn(finished, gameRules([1, 2], { winCondition })), { b: 1 });
        expect(nextStep(second, gameRules([1, 2], { winCondition }))).toBe('finishGame');
    });

    it('also exist among the tiebreakers', () => {
        const tiebreakers = simple(2);
        const last = { ...firstRound(gameRules([])), roundIndex: 3 };
        const tied = finishRound(last, { a: 1, b: 1 });
        expect(moveOn(tied, gameRules([4], { tiebreakers }))).toMatchObject({
            roundIndex: 5,
            skippedRounds: [4],
        });
        expect(nextStep(tied, gameRules([4, 5], { tiebreakers }))).toBe('finishGame');
    });
});
