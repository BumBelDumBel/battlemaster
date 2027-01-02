import type { GameProblem } from '@/application/gameModules/gameLogic.ts';
import { addItems, hasEqualItems, isEmptyItem, type Item } from '@/domain/items.ts';
import { preselectedUnit, type UnitType } from '@/domain/numbers/units.ts';
import { isEmptyValueItem, withFittingValues, type ValueItem } from '@/domain/numbers/valueItems.ts';
import { poolOf, poolReach, questionsOf } from './pool.ts';
import {
    MAX_COMPARED_ITEMS,
    MAX_LIAR_ITEMS,
    MAX_POOL_QUESTIONS,
    MIN_COMPARED_ITEMS,
    MIN_LIAR_ITEMS,
    type Game,
    type HigherLowerRound,
    type Kind,
    type LiarItem,
    type LiarRound,
    type RapidQuestion,
    type RapidRound,
    type Round,
    type RoundOf,
} from './schema.ts';
import { resolveSettings, type Settings } from './settings.ts';

const NEW_ROUNDS: { [K in Kind]: () => RoundOf<K> } = {
    rapid: () => ({ kind: 'rapid', questions: [], end: { type: 'pool' } }),
    higherLower: () => ({
        kind: 'higherLower',
        question: '',
        unitType: 'number',
        items: [{}, {}, {}],
    }),
    liar: () => ({ kind: 'liar', statement: '', items: Array.from({ length: 10 }, () => ({})) }),
};

export function createGame(name: string): Game {
    return {
        name,
        winCondition: { type: 'playAll' },
        tiebreakerCount: 0,
        defaults: { kind: 'rapid' },
        rounds: [],
    };
}

const newRound = (kind: Kind) => NEW_ROUNDS[kind]();

export const createRound = ({ defaults: { kind } }: Pick<Game, 'defaults'>): Round => newRound(kind);

/** The text that introduces the round, or that of the first question. */
function titleTextOf(round: Round): string | undefined {
    if (round.kind === 'rapid') return round.questions[0]?.text;
    return round.kind === 'liar' ? round.statement : round.question;
}

/** Keeps the name. The items and settings mean something different in every kind. */
export function changeKind(round: Round, kind: Kind): Round {
    if (round.kind === kind) return round;
    const { shortName } = round;
    return { ...newRound(kind), ...(shortName !== undefined && { shortName }) };
}

/** The short name, or else the text that introduces the round. */
export const roundLabel = (round: Round): string =>
    [round.shortName, titleTextOf(round)].map((text) => text?.trim() ?? '').find((text) => text !== '') ?? '';

/** Everything is inherited again that has this name. */
export function withoutSetting(round: Round, key: string): Round {
    const { [key as keyof Round]: _old, ...rest } = round;
    return rest as Round;
}

/** What was inherited is a good start for an own value. */
export const withOwnSetting = <K extends Kind>(
    game: Game,
    round: RoundOf<K>,
    key: keyof Settings[K],
): RoundOf<K> => ({ ...round, [key]: resolveSettings(game, round)[key] });

// Who's a liar?

/** From a pasted line like `Sydney | liar`. Without the addition, the item fits. */
export function toLiarItem(parts: readonly string[]): LiarItem {
    const hasMark = parts.length > 1 && parts.at(-1)?.toLowerCase() === 'liar';
    const text = (hasMark ? parts.slice(0, -1) : parts).join(' | ');
    return hasMark ? { text, liar: true } : { text };
}

export const addLiarItems = (items: readonly LiarItem[], added: readonly LiarItem[]): LiarItem[] =>
    addItems(items, added, {
        isEmpty: (item) => isEmptyItem(item) && item.liar !== true,
        create: (): LiarItem => ({}),
        min: MIN_LIAR_ITEMS,
        max: MAX_LIAR_ITEMS,
    });

// Rapid fire

/** From a pasted line like `The sun is a star | true`. Without the addition, the answer is still missing. */
export function toRapidQuestion(parts: readonly string[]): RapidQuestion {
    const mark = parts.length > 1 ? parts.at(-1)?.toLowerCase() : undefined;
    const answer = mark === 'true' ? true : mark === 'false' ? false : null;
    return answer === null ? { text: parts.join(' | ') } : { text: parts.slice(0, -1).join(' | '), answer };
}

/** Empty questions are replaced, as they only wait for some content. */
export const addRapidQuestions = (
    questions: readonly RapidQuestion[],
    added: readonly RapidQuestion[],
    max: number,
): RapidQuestion[] =>
    addItems(questions, added, {
        isEmpty: (question) => isEmptyItem(question) && question.answer === undefined,
        create: (): RapidQuestion => ({}),
        min: 0,
        max,
    });

/** The pool only exists if something is in it. */
export function withPool({ pool, ...game }: Game, rapidQuestions: readonly RapidQuestion[]): Game {
    const { rapidQuestions: _old, ...others } = pool ?? {};
    const changed = {
        ...others,
        ...(rapidQuestions.length > 0 && { rapidQuestions: rapidQuestions.slice(0, MAX_POOL_QUESTIONS) }),
    };
    return Object.keys(changed).length > 0 ? { ...game, pool: changed } : game;
}

// Higher Lower

/** Dates and numbers are different, so only fitting values remain. */
export function changeUnitType(round: HigherLowerRound, unitType: UnitType): HigherLowerRound {
    const { unit: _old, ...rest } = round;
    const unit = preselectedUnit(unitType);
    return {
        ...rest,
        unitType,
        ...(unit !== undefined && { unit }),
        items: withFittingValues(round.items, unitType),
    };
}

export const addComparedItems = (items: readonly ValueItem[], added: readonly ValueItem[]): ValueItem[] =>
    addItems(items, added, {
        isEmpty: isEmptyValueItem,
        create: (): ValueItem => ({}),
        min: MIN_COMPARED_ITEMS,
        max: MAX_COMPARED_ITEMS,
    });

/** Every choice would be right. */
const hasEqualNeighbors = (items: readonly ValueItem[]) =>
    items.some(({ value }, index) => value !== undefined && value === items[index - 1]?.value);

/** Each problem with the name of its field in the editor. */
const PROBLEMS = {
    statementMissing: { field: 'statement', unfilled: true },
    itemMissing: { field: 'items', unfilled: true },
    equalItems: { field: 'items', unfilled: false, severity: 'warning' },
    noLiar: { field: 'items', unfilled: false, severity: 'warning' },
    questionMissing: { field: 'questions', unfilled: true },
    answerMissing: { field: 'questions', unfilled: true },
    equalQuestions: { field: 'questions', unfilled: false, severity: 'warning' },
    noQuestions: { field: 'questions', unfilled: true },
    nothingToPlay: { field: 'questions', unfilled: true },
    comparisonMissing: { field: 'question', unfilled: true },
    unitMissing: { field: 'unit', unfilled: true },
    valueMissing: { field: 'items', unfilled: true },
    equalNeighbors: { field: 'items', unfilled: false, severity: 'warning' },
    tiebreakerOnPool: { field: 'questions', unfilled: false, severity: 'warning' },
} as const satisfies Record<string, Omit<GameProblem, 'code' | 'roundIndex'>>;
type ProblemCode = keyof typeof PROBLEMS;

/** The same for the shared list, which is on its own page. */
const POOL_PROBLEMS = {
    questionMissing: { unfilled: true },
    answerMissing: { unfilled: true },
    equalQuestions: { unfilled: false, severity: 'warning' },
    poolShort: { unfilled: false, severity: 'warning' },
} as const satisfies Partial<Record<string, Omit<GameProblem, 'code' | 'roundIndex' | 'field'>>>;

const when = <Code>(condition: boolean, code: Code): Code[] => (condition ? [code] : []);

const questionProblems = (questions: readonly RapidQuestion[]) => [
    ...when(questions.some(isEmptyItem), 'questionMissing' as const),
    ...when(
        questions.some(({ answer }) => answer === undefined),
        'answerMissing' as const,
    ),
    ...when(hasEqualItems(questions), 'equalQuestions' as const),
];

function rapidProblems(game: Game, round: RapidRound, isTiebreaker: boolean): ProblemCode[] {
    const { questions, end } = round;
    const isOnlyPool = questions.length === 0 && end.type === 'pool';
    const canPlay = questionsOf(game, round, { poolStart: 0, skipped: 0 }).length > 0;
    return [
        ...when(questions.length === 0 && end.type === 'round', 'noQuestions' as const),
        ...when(isOnlyPool && !canPlay, 'nothingToPlay' as const),
        ...questionProblems(questions),
        ...when(isOnlyPool && canPlay && isTiebreaker, 'tiebreakerOnPool' as const),
    ];
}

function liarProblems({ statement, items }: LiarRound): ProblemCode[] {
    return [
        ...when(statement.trim() === '', 'statementMissing' as const),
        ...when(items.some(isEmptyItem), 'itemMissing' as const),
        ...when(hasEqualItems(items), 'equalItems' as const),
        ...when(!items.some(({ liar }) => liar === true), 'noLiar' as const),
    ];
}

function higherLowerProblems({ question, unitType, unit = '', items }: HigherLowerRound): ProblemCode[] {
    return [
        ...when(question.trim() === '', 'comparisonMissing' as const),
        ...when(unitType === 'custom' && unit.trim() === '', 'unitMissing' as const),
        ...when(items.some(isEmptyItem), 'itemMissing' as const),
        ...when(
            items.some(({ value }) => value === undefined),
            'valueMissing' as const,
        ),
        ...when(hasEqualItems(items), 'equalItems' as const),
        ...when(hasEqualNeighbors(items), 'equalNeighbors' as const),
    ];
}

function problemsOf(game: Game, round: Round, roundIndex: number): ProblemCode[] {
    switch (round.kind) {
        case 'rapid':
            return rapidProblems(game, round, roundIndex >= game.rounds.length - game.tiebreakerCount);
        case 'liar':
            return liarProblems(round);
        case 'higherLower':
            return higherLowerProblems(round);
    }
}

export function findProblems(game: Game): GameProblem[] {
    const pool = poolOf(game);
    const ofPool = [
        ...questionProblems(pool),
        // An empty list is a problem of the rounds that need it.
        ...when(pool.length > 0 && poolReach(game)?.isShort === true, 'poolShort' as const),
    ];
    return [
        ...ofPool.map((code) => ({ code, roundIndex: null, field: 'pool', ...POOL_PROBLEMS[code] })),
        ...game.rounds.flatMap((round, roundIndex) =>
            problemsOf(game, round, roundIndex).map((code) => ({ code, roundIndex, ...PROBLEMS[code] })),
        ),
    ];
}

const itemsOf = (round: Round): readonly Item[] => (round.kind === 'rapid' ? round.questions : round.items);

export const listAssets = (game: Game): string[] =>
    [...poolOf(game), ...game.rounds.flatMap(itemsOf)].flatMap(({ image }) => image ?? []);
