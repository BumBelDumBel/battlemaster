import type { GameProblem } from '@/application/gameModules/gameLogic.ts';
import type { AnswerType, Game, Round } from './schema.ts';

export const DEFAULT_ANSWER_TYPES: { [T in AnswerType['type']]: Extract<AnswerType, { type: T }> } = {
    buzzer: { type: 'buzzer', openAgain: true, bannedAfterWrong: true },
    input: { type: 'input' },
    estimation: { type: 'estimation', unitType: 'number' },
};

export function createGame(name: string): Game {
    return {
        name,
        winCondition: { type: 'playAll' },
        tiebreakerCount: 0,
        defaults: { answerType: DEFAULT_ANSWER_TYPES.buzzer },
        rounds: [],
    };
}

export function createRound(game: Game): Round {
    return { question: [{ type: 'text', value: '' }], answerType: game.defaults.answerType };
}

/** The short name, or else the start of the question. */
export function roundLabel({ shortName, question }: Round): string {
    if (shortName?.trim()) return shortName.trim();
    const text = question.find((part) => part.type === 'text' && part.value.trim() !== '');
    return (text ?? question.find((part) => part.type !== 'text'))?.value.trim() ?? '';
}

/** Keeps the answer if it is also valid for the new answer type. */
export function changeAnswerType(round: Round, answerType: AnswerType): Round {
    const { answer, ...rest } = round;
    const needsNumber = answerType.type === 'estimation';
    if (answer === undefined || (typeof answer === 'number') === needsNumber) return { ...round, answerType };
    if (!needsNumber) return { ...rest, answerType, answer: String(answer) };

    const compact = String(answer).replace(/\s/g, '');
    const number = Number(compact);
    return compact !== '' && Number.isFinite(number)
        ? { ...rest, answerType, answer: number }
        : { ...rest, answerType };
}

/** Each problem with the name of its field in the editor. */
const FIELDS = {
    questionMissing: 'question',
    textMissing: 'text',
    answerMissing: 'answer',
    unitMissing: 'unit',
} as const;

function problemsOfRound({ question, answer, answerType }: Round): (keyof typeof FIELDS)[] {
    const problems: (keyof typeof FIELDS)[] = [];
    if (question.length === 0) problems.push('questionMissing');
    else if (question.some((part) => part.type === 'text' && !part.value.trim()))
        problems.push('textMissing');
    if (answer === undefined || (typeof answer === 'string' && !answer.trim()))
        problems.push('answerMissing');
    if (answerType.type === 'estimation' && answerType.unitType === 'custom' && !answerType.unit?.trim()) {
        problems.push('unitMissing');
    }
    return problems;
}

export function findProblems(game: Game): GameProblem[] {
    return game.rounds.flatMap((round, roundIndex) =>
        problemsOfRound(round).map((code) => ({ code, roundIndex, field: FIELDS[code], unfilled: true })),
    );
}

export function listAssets(game: Game): string[] {
    const media = game.rounds.flatMap(({ question }) => question.filter(({ type }) => type !== 'text'));
    return [...new Set(media.map(({ value }) => value))];
}
