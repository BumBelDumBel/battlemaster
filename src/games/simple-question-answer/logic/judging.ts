import type { RoundLimits } from '@/domain/battle/battle.ts';
import type { Points } from '@/domain/battle/winCondition.ts';
import { isInside } from '@/domain/geo/bounds.ts';
import { boundsOfSection } from '@/domain/geo/mapSettings.ts';
import { nameOfEntry } from '@/domain/texts/matching.ts';
import { measureToSpot } from '@/domain/geo/flat.ts';
import { measureTo } from '@/domain/geo/targets.ts';
import { colorDistance, normalizeColor } from '@/domain/numbers/colors.ts';
import { daysBetween, isDate } from '@/domain/numbers/dates.ts';
import { countDecimals } from '@/domain/numbers/numberFormat.ts';
import {
    convert,
    distance,
    isMeasured,
    isSameDistance,
    unitsOf,
    unitsOfSystem,
} from '@/domain/numbers/units.ts';
import type { Steps } from '@/domain/steps.ts';
import { maxPointsForCounts, pointsForCounts, winnersOf, type Counts } from './counting.ts';
import { judgeCells } from './field.ts';
import { countParts, entriesOf, judgeTexts, type Verdicts } from './lists.ts';
import { countInPlace, isCompleteOrder } from './order.ts';
import type { GivenAnswer } from './round.ts';
import {
    answerKindOf,
    isYesNo,
    maxDecimalsOf,
    MIN_PICKS,
    spotTargetOf,
    targetOf,
    type AnswerType,
    type BuzzAgain,
    type EstimationType,
    type Game,
    type MultipleChoiceType,
    type Round,
    type UnitFilter,
} from './schema.ts';
import { resolveSettings } from './settings.ts';
import { pointsForHint, stepCountOf } from './stepRounds.ts';

export type Answers = Readonly<Record<string, GivenAnswer>>;

// ---- Which answers are possible ----

/** The units that belong to a filter. */
export function unitsOfFilter({ unitType, unit }: EstimationType, filter: UnitFilter): string[] {
    switch (filter) {
        case 'answerUnit':
            return isMeasured(unitType) && unit !== undefined ? [unit] : [];
        case 'all':
            return unitsOf(unitType);
        default:
            return unitsOfSystem(unitType, filter);
    }
}

/** The units players can choose from. Empty if there is nothing to choose. */
export function allowedUnitsOf(type: EstimationType): string[] {
    const { unitType, allowedUnits = 'all' } = type;
    return Array.isArray(allowedUnits)
        ? unitsOf(unitType).filter((unit) => allowedUnits.includes(unit))
        : unitsOfFilter(type, allowedUnits);
}

/** How many options have to be chosen at least and at most. */
export function pickLimits({ pick, pickCount = MIN_PICKS, options }: MultipleChoiceType): [number, number] {
    if (pick === 'one') return [1, 1];
    return pick === 'exactly' ? [pickCount, pickCount] : [1, options.length];
}

export function isValidAnswer({ answerType }: Pick<Round, 'answerType'>, answer: GivenAnswer): boolean {
    if ('choices' in answer) {
        if (answerType.type !== 'multipleChoice') return false;
        const { choices } = answer;
        const [min, max] = pickLimits(answerType);
        return (
            new Set(choices).size === choices.length &&
            choices.every((index) => index < answerType.options.length) &&
            choices.length >= min &&
            choices.length <= max
        );
    }
    if ('texts' in answer) return answerType.type === 'nameMany';
    if ('cells' in answer) {
        return answerType.type === 'field' && answer.cells.length === answerType.cells.length;
    }
    if ('order' in answer) return answerType.type === 'order' && isCompleteOrder(answer.order, answerType);
    if ('lat' in answer) {
        if (answerType.type !== 'map') return false;
        // Whether it is inside of a country is only known by the map of the player.
        const bounds = boundsOfSection(answerType.section);
        return bounds === null || isInside(answer.lng, answer.lat, bounds);
    }
    if ('x' in answer) return answerType.type === 'imagePin';
    const kind = answerKindOf(answerType);
    if ('value' in answer) {
        if (answerType.type !== 'estimation' || kind !== 'number') return false;
        const { unitType } = answerType;
        const hasUnit = isMeasured(unitType)
            ? answer.unit !== undefined && allowedUnitsOf(answerType).includes(answer.unit)
            : answer.unit === undefined;
        return hasUnit && countDecimals(answer.value) <= maxDecimalsOf(answerType);
    }
    switch (answerType.type) {
        case 'input':
            return true;
        case 'yesNo':
            return isYesNo(answer.text);
        case 'color':
            return normalizeColor(answer.text) !== null;
        case 'estimation':
            return kind === 'date' && isDate(answer.text);
        default:
            return false;
    }
}

// ---- Who is right ----

function normalize(text: string): string {
    return text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function isRight({ answerType, answer: solution }: Round, given: GivenAnswer): boolean {
    if ('choices' in given) {
        if (answerType.type !== 'multipleChoice') return false;
        const { options, pick } = answerType;
        const hasOnlyCorrect = given.choices.every((index) => options[index]?.correct);
        const correctCount = options.filter(({ correct }) => correct).length;
        return hasOnlyCorrect && (pick !== 'any' || given.choices.length === correctCount);
    }
    return 'text' in given && typeof solution === 'string' && normalize(given.text) === normalize(solution);
}

export interface RankedAnswer {
    playerId: string;
    /** The value in the unit of the solution, or null if this is the unit used by the player. */
    converted: number | null;
    /**
     * How far it is off, in the unit of the solution, in days, in kilometers, in percent of the
     * longer side of a picture, or as the distance of two colors. Negative if it is too low or too early.
     */
    difference: number;
    /** How many players are closer. */
    betterCount: number;
}

/** Of a single answer, or null if it does not fit to the solution. */
function measure(
    { answerType, answer: solution }: Round,
    given: GivenAnswer,
): { distance: number; difference: number; converted: number | null } | null {
    if (answerType.type === 'color' && typeof solution === 'string' && 'text' in given) {
        const difference = colorDistance(given.text, solution);
        return { distance: difference, difference, converted: null };
    }
    if (answerType.type === 'map') {
        const target = targetOf(solution);
        if (!target || !('lat' in given)) return null;
        const { distance: off } = measureTo(target, given);
        return { distance: off, difference: off, converted: null };
    }
    if (answerType.type === 'imagePin') {
        const target = spotTargetOf(solution);
        if (!target || !('x' in given)) return null;
        const off = 100 * measureToSpot(target, given, answerType.ratio ?? 1).distance;
        return { distance: off, difference: off, converted: null };
    }
    if (answerType.type !== 'estimation') return null;
    if (typeof solution === 'string' && 'text' in given) {
        const difference = daysBetween(given.text, solution);
        return { distance: Math.abs(difference), difference, converted: null };
    }
    if (typeof solution !== 'number' || !('value' in given)) return null;
    const { unitType } = answerType;
    const unit = isMeasured(unitType) ? answerType.unit : undefined;
    const value = convert(unitType, given, unit);
    const off = distance(unitType, given, { value: solution, unit });
    return {
        distance: off,
        // Conversions are not exact, but the distance takes care of that.
        difference: off === 0 ? 0 : value - solution,
        converted: given.unit === unit ? null : value,
    };
}

/** For all answer types that are about being close: all answers, the closest ones first. */
export function rankAnswers(round: Round, answers: Answers): RankedAnswer[] {
    const measured = Object.entries(answers)
        .flatMap(([playerId, given]) => {
            const result = measure(round, given);
            return result ? [{ playerId, ...result }] : [];
        })
        .sort((a, b) => a.distance - b.distance);
    return measured.map(({ playerId, converted, difference, distance: own }) => ({
        playerId,
        converted,
        difference,
        betterCount: measured.filter((other) => other.distance < own && !isSameDistance(other.distance, own))
            .length,
    }));
}

/** For all answer types where an answer has several parts. */
export function countAnswers(
    { answer: solution, answerType }: Round,
    answers: Answers,
    verdicts: Verdicts,
): Counts {
    return Object.fromEntries(
        Object.entries(answers).flatMap(([id, answer]) => {
            if ('order' in answer) return [[id, countInPlace(answer.order)]];
            if ('texts' in answer) {
                return [[id, countParts(judgeTexts(entriesOf(solution), answer.texts, verdicts))]];
            }
            if ('cells' in answer && answerType.type === 'field') {
                return [[id, countParts(judgeCells(answerType, answer.cells, verdicts))]];
            }
            return [];
        }),
    );
}

/** How many parts a complete answer has. Infinity if nobody knows. */
function sizeOf({ answer, answerType }: Round): number {
    if (answerType.type === 'order') return answerType.items.length;
    if (answerType.type === 'field') return answerType.cells.length;
    if (answerType.type !== 'nameMany') return 0;
    return answerType.isComplete ? entriesOf(answer).filter((entry) => nameOfEntry(entry)).length : Infinity;
}

/** Everyone who should get points, according to the app. */
export function suggestCorrect(
    game: Game,
    round: Round,
    answers: Answers,
    verdicts: Verdicts = {},
): string[] {
    const resolved = resolveSettings(game, round.answerType);
    const { type } = resolved;
    if (type === 'order' || type === 'nameMany' || type === 'field') {
        return winnersOf(resolved.points, countAnswers(round, answers, verdicts), sizeOf(round));
    }
    if (type === 'estimation' || type === 'color' || type === 'map' || type === 'imagePin') {
        return rankAnswers(round, answers)
            .filter(({ betterCount }) => betterCount === 0)
            .map(({ playerId }) => playerId);
    }
    return Object.entries(answers)
        .filter(([, answer]) => isRight(round, answer))
        .map(([playerId]) => playerId);
}

/** Whether the app knows for sure who gets points. Otherwise, the host decides. */
export function isClear(game: Game, round: Round, correct: readonly string[], answers: Answers): boolean {
    const resolved = resolveSettings(game, round.answerType);
    switch (resolved.type) {
        case 'yesNo':
        case 'multipleChoice':
        case 'order':
        case 'nameMany':
        case 'field':
            return true;
        case 'estimation':
        case 'color':
            return resolved.points.strategy === 'ranked' || correct.length === 1;
        case 'map':
        case 'imagePin':
            // Everyone who has hit the area gets points.
            return (
                resolved.points.strategy === 'ranked' ||
                correct.length === 1 ||
                rankAnswers(round, answers)[0]?.difference === 0
            );
        default:
            return false;
    }
}

// ---- Points ----

/** Without everyone whose points do not change. Null if nothing changes at all. */
function onlyChanges(points: Points): Points | null {
    const changes = Object.entries(points).filter(([, value]) => value !== 0);
    return changes.length > 0 ? Object.fromEntries(changes) : null;
}

/** For someone who has answered after buzzing. */
export function pointsForBuzz(
    game: Game,
    { answerType }: Round,
    playerId: string,
    isCorrect: boolean,
    playerIds: readonly string[],
    roundPoints: Points,
    /** Only for answer types that go on step by step. */
    steps: Steps | null = null,
): Points | null {
    const { points } = resolveSettings(game, answerType);
    if (!('wrongEffect' in points)) return null;
    const { wrong, wrongEffect } = points;
    const correct = 'correct' in points ? points.correct : steps ? pointsForHint(steps) : 0;
    if (isCorrect) return onlyChanges({ [playerId]: correct });
    if (wrongEffect === 'none') return null;
    if (wrongEffect === 'lose') {
        // Nobody can lose more than they have, unless points can be negative.
        const loss = game.negativePoints ? wrong : Math.min(wrong, roundPoints[playerId] ?? 0);
        return onlyChanges({ [playerId]: -loss });
    }
    const others = playerIds.filter((id) => id !== playerId);
    return onlyChanges(Object.fromEntries(others.map((id) => [id, wrong])));
}

/** What someone gets in addition for an exact answer. */
export function bonusFor(game: Game, round: Round, answers: Answers, playerId: string): number {
    const { points } = resolveSettings(game, round.answerType);
    if (!('bonus' in points)) return 0;
    const isExact = rankAnswers(round, answers).some(
        (entry) => entry.playerId === playerId && entry.difference === 0,
    );
    return isExact ? points.bonus : 0;
}

/** For everyone at once, at the end of a round without a buzzer. */
export function pointsForAnswers(
    game: Game,
    round: Round,
    answers: Answers,
    correct: readonly string[],
    playerCount: number,
    verdicts: Verdicts = {},
): Points | null {
    const resolved = resolveSettings(game, round.answerType);
    switch (resolved.type) {
        case 'buzzer':
        case 'multibuzzer':
        case 'tolerance':
        case 'hints':
            return null;
        case 'estimation':
        case 'color':
        case 'map':
        case 'imagePin': {
            const { strategy, closest } = resolved.points;
            const ranking = rankAnswers(round, answers);
            const bonusOf = (playerId: string) => bonusFor(game, round, answers, playerId);
            return onlyChanges(
                Object.fromEntries(
                    strategy === 'ranked'
                        ? ranking.map(({ playerId, betterCount }) => [
                              playerId,
                              playerCount - 1 - betterCount + bonusOf(playerId),
                          ])
                        : correct.map((id) => [id, closest + bonusOf(id)]),
                ),
            );
        }
        case 'order':
        case 'nameMany':
        case 'field': {
            const counts = countAnswers(round, answers, verdicts);
            return onlyChanges(pointsForCounts(resolved.points, counts, sizeOf(round), playerCount));
        }
        default:
            return onlyChanges(Object.fromEntries(correct.map((id) => [id, resolved.points.correct])));
    }
}

/** When someone who was wrong can buzz again. Of a multibuzzer, only the host decides. */
export function buzzAgainOf(answerType: AnswerType): BuzzAgain {
    if ('buzzAgain' in answerType) return answerType.buzzAgain;
    if (answerType.type !== 'buzzer') return 'now';
    if (!answerType.openAgain) return 'endRound';
    return answerType.bannedAfterWrong ? 'never' : 'now';
}

/** How often a single player can be wrong. */
function maxWrong(answerType: AnswerType): number {
    const again = buzzAgainOf(answerType);
    if (again === 'now') return Infinity;
    return again === 'nextStep' ? stepCountOf(answerType) : 1;
}

/** How the points of a single player can change in a round. */
export function limitsOf(game: Game, round: Round, playerCount: number): RoundLimits {
    const { answerType } = round;
    const resolved = resolveSettings(game, answerType);
    switch (resolved.type) {
        case 'buzzer':
        case 'multibuzzer':
        case 'tolerance':
        case 'hints': {
            const { wrong, wrongEffect } = resolved.points;
            // Of hints, the first one is worth the most.
            const correct = 'correct' in resolved.points ? resolved.points.correct : stepCountOf(answerType);
            const isMulti = resolved.type === 'multibuzzer';
            const goesOn = buzzAgainOf(answerType) !== 'endRound';
            const forWrong = (count: number) => (wrong === 0 || count === 0 ? 0 : wrong * count);
            const wrongOfOthers =
                wrongEffect === 'others' && playerCount > 1
                    ? forWrong(goesOn ? maxWrong(answerType) * (playerCount - 1) : 1)
                    : 0;
            return {
                maxGain: isMulti
                    ? correct > 0
                        ? Infinity
                        : wrongOfOthers
                    : goesOn
                      ? correct + wrongOfOthers
                      : Math.max(correct, wrongOfOthers),
                maxLoss: wrongEffect === 'lose' ? forWrong(maxWrong(answerType)) : 0,
                rightAnswer: correct,
            };
        }
        case 'estimation':
        case 'color':
        case 'map':
        case 'imagePin': {
            const { strategy, closest, bonus } = resolved.points;
            const best = (strategy === 'ranked' ? playerCount - 1 : closest) + bonus;
            return { maxGain: best, maxLoss: 0, rightAnswer: best };
        }
        case 'order':
        case 'nameMany':
        case 'field': {
            const best = maxPointsForCounts(resolved.points, sizeOf(round), playerCount);
            return { maxGain: best, maxLoss: 0, rightAnswer: best };
        }
        default: {
            const { correct } = resolved.points;
            return { maxGain: correct, maxLoss: 0, rightAnswer: correct };
        }
    }
}
