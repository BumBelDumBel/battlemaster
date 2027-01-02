import type { GameProblem } from '@/application/gameModules/gameLogic.ts';
import { addItems, hasEqualItems, isEmptyItem } from '@/domain/items.ts';
import {
    MAX_LIAR_ITEMS,
    MIN_LIAR_ITEMS,
    type Game,
    type Kind,
    type LiarItem,
    type Round,
    type RoundOf,
} from './schema.ts';
import { resolveSettings, type Settings } from './settings.ts';

const NEW_ROUNDS: { [K in Kind]: () => RoundOf<K> } = {
    liar: () => ({ kind: 'liar', statement: '', items: Array.from({ length: 10 }, () => ({})) }),
};

export function createGame(name: string): Game {
    return {
        name,
        winCondition: { type: 'playAll' },
        tiebreakerCount: 0,
        defaults: { kind: 'liar' },
        rounds: [],
    };
}

const newRound = (kind: Kind) => NEW_ROUNDS[kind]();

export const createRound = ({ defaults: { kind } }: Pick<Game, 'defaults'>): Round => newRound(kind);

/** The text that introduces the round. */
const titleTextOf = (round: Round): string => round.statement;

/** Keeps the texts. The settings mean something different in every kind. */
export function changeKind(round: Round, kind: Kind): Round {
    const { shortName } = round;
    return {
        ...newRound(kind),
        ...(shortName !== undefined && { shortName }),
        statement: titleTextOf(round),
    };
}

/** The short name, or else the statement. */
export const roundLabel = (round: Round): string =>
    [round.shortName, titleTextOf(round)].map((text) => text?.trim() ?? '').find((text) => text !== '') ?? '';

/** Everything is inherited again that has this name. */
export function withoutSetting(round: Round, key: string): Round {
    const { [key as keyof Round]: _old, ...rest } = round;
    return rest as Round;
}

/** What was inherited is a good start for an own value. */
export function withOwnSetting<K extends Kind>(game: Game, round: RoundOf<K>, key: keyof Settings[K]) {
    return { ...round, [key]: resolveSettings(game, round)[key] };
}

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

/** Each problem with the name of its field in the editor. */
const PROBLEMS = {
    statementMissing: { field: 'statement', unfilled: true },
    itemMissing: { field: 'items', unfilled: true },
    equalItems: { field: 'items', unfilled: false, severity: 'warning' },
    noLiar: { field: 'items', unfilled: false, severity: 'warning' },
} as const satisfies Record<string, Omit<GameProblem, 'code' | 'roundIndex'>>;
type ProblemCode = keyof typeof PROBLEMS;

const when = (condition: boolean, code: ProblemCode): ProblemCode[] => (condition ? [code] : []);

function problemsOf(round: Round): ProblemCode[] {
    const { statement, items } = round;
    return [
        ...when(statement.trim() === '', 'statementMissing'),
        ...when(items.some(isEmptyItem), 'itemMissing'),
        ...when(hasEqualItems(items), 'equalItems'),
        ...when(!items.some(({ liar }) => liar === true), 'noLiar'),
    ];
}

export function findProblems(game: Game): GameProblem[] {
    return game.rounds.flatMap((round, roundIndex) =>
        problemsOf(round).map((code) => ({ code, roundIndex, ...PROBLEMS[code] })),
    );
}

export function listAssets({ rounds }: Game): string[] {
    return rounds.flatMap(({ items }) => items).flatMap(({ image }) => image ?? []);
}
