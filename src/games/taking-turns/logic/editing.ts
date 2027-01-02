import type { GameProblem } from '@/application/gameModules/gameLogic.ts';
import { addItems } from '@/domain/items.ts';
import { findDuplicate, nameOfEntry } from '@/domain/texts/matching.ts';
import {
    MAX_ENTRIES,
    MIN_ENTRIES,
    type Entry,
    type Game,
    type Kind,
    type Round,
    type RoundOf,
} from './schema.ts';

/** What is new in a round if its kind is chosen. */
type Content<K extends Kind> = Omit<
    RoundOf<K>,
    'kind' | 'shortName' | 'question' | 'strikes' | 'points' | 'nothingLeft'
>;

const NEW_CONTENT: { [K in Kind]: () => Content<K> } = {
    list: () => ({ numbered: true, entries: Array.from({ length: 10 }, () => ({ text: '' })) }),
};

export function createGame(name: string): Game {
    return {
        name,
        winCondition: { type: 'playAll' },
        tiebreakerCount: 0,
        defaults: { kind: 'list' },
        rounds: [],
    };
}

const newRound = (kind: Kind) => ({ kind, question: '', ...NEW_CONTENT[kind]() }) as Round;

export const createRound = ({ defaults: { kind } }: Game): Round => newRound(kind);

/** The short name, or else the question. */
export const roundLabel = ({ shortName, question }: Round): string =>
    [shortName, question].map((text) => text?.trim() ?? '').find((text) => text !== '') ?? '';

/** From a pasted line like `Mount Everest | Sagarmatha`. */
export const toEntry = (parts: readonly string[]): Entry => ({
    text: parts.filter((part) => part !== '').join(' | '),
});

export const addEntries = (entries: readonly Entry[], added: readonly Entry[]): Entry[] =>
    addItems(entries, added, {
        isEmpty: ({ text, detail = '' }) => text.trim() === '' && detail.trim() === '',
        create: (): Entry => ({ text: '' }),
        min: MIN_ENTRIES,
        max: MAX_ENTRIES,
    });

/** Each problem with the name of its field in the editor. */
const PROBLEMS = {
    questionMissing: { field: 'question', unfilled: true },
    entryMissing: { field: 'entries', unfilled: true },
    equalEntries: { field: 'entries', unfilled: false },
} as const satisfies Record<string, Omit<GameProblem, 'code' | 'roundIndex'>>;
type ProblemCode = keyof typeof PROBLEMS;

const when = (condition: boolean, code: ProblemCode): ProblemCode[] => (condition ? [code] : []);

function problemsOfKind({ entries }: Round): ProblemCode[] {
    const texts = entries.map(({ text }) => text);
    return [
        ...when(
            texts.some((text) => nameOfEntry(text) === ''),
            'entryMissing',
        ),
        ...when(findDuplicate(texts) !== null, 'equalEntries'),
    ];
}

export function findProblems(game: Game): GameProblem[] {
    return game.rounds.flatMap((round, roundIndex) =>
        [...when(round.question.trim() === '', 'questionMissing'), ...problemsOfKind(round)].map((code) => ({
            code,
            roundIndex,
            ...PROBLEMS[code],
        })),
    );
}

export function listAssets(_game: Game): string[] {
    return [];
}
