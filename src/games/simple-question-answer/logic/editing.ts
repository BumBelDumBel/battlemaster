import type { GameProblem } from '@/application/gameModules/gameLogic.ts';
import { parseNumber } from '@/domain/numbers/numberFormat.ts';
import type { Answering, AnswerType, Game, MediaPart, QuestionPart, Round } from './schema.ts';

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

export function createRound({ defaults: { question = '', ...answering } }: Game): Round {
    return { question: createQuestion(question, []), ...answering };
}

/** The Creator only supports one text, which comes first. An empty one is left out. */
export function createQuestion(text: string, media: readonly MediaPart[]): QuestionPart[] {
    return [...(text === '' ? [] : [{ type: 'text', value: text } as const]), ...media];
}

export function textOf(question: readonly QuestionPart[]): string {
    return question.find(({ type }) => type === 'text')?.value ?? '';
}

export function mediaOf(question: readonly QuestionPart[]): MediaPart[] {
    return question.filter((part) => part.type !== 'text');
}

export function whyNotEditable({ question }: Round): string | null {
    return question.filter(({ type }) => type === 'text').length > 1 ? 'severalTexts' : null;
}

/** Replaced by the name of the file. */
export const TITLE_PLACEHOLDER = '%title%';

/** What rounds that are created from media files have in common. All texts can contain the placeholder. */
export interface RoundTemplate {
    shortName: string;
    question: string;
    /** Also a text for estimations. If it is not a number in the end, the answer is left out. */
    answer: string;
    answerHint: string;
    answerType: AnswerType;
}

export function createRoundFromMedia(template: RoundTemplate, fileName: string, part: MediaPart): Round {
    const title = fileName.replace(/(?<=.)\.[^.]*$/, '');
    const fill = (text: string) => text.replaceAll(TITLE_PLACEHOLDER, () => title);
    const { answerType } = template;
    const shortName = fill(template.shortName);
    const answerText = fill(template.answer);
    const answer = answerType.type === 'estimation' ? parseNumber(answerText) : answerText;
    const answerHint = fill(template.answerHint);
    return {
        ...(shortName && { shortName }),
        question: createQuestion(fill(template.question), [part]),
        answerType,
        ...(answer !== null && answer !== '' && { answer }),
        ...(answerHint && { answerHint }),
    };
}

/** The short name, or else the start of the question. */
export function roundLabel({ shortName, question }: Round): string {
    if (shortName?.trim()) return shortName.trim();
    const text = question.find((part) => part.type === 'text' && part.value.trim() !== '');
    return (text ?? question.find((part) => part.type !== 'text'))?.value.trim() ?? '';
}

/** Keeps the answer if it is also valid for the new answer type. */
export function changeAnswerType(answering: Answering, answerType: AnswerType): Answering {
    const { answer, ...rest } = answering;
    const needsNumber = answerType.type === 'estimation';
    if (answer === undefined || (typeof answer === 'number') === needsNumber)
        return { ...answering, answerType };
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
    answerMissing: 'answer',
    unitMissing: 'unit',
} as const;

function problemsOfRound({ question, answer, answerType }: Round): (keyof typeof FIELDS)[] {
    const problems: (keyof typeof FIELDS)[] = [];
    if (!question.some(({ value }) => value.trim())) problems.push('questionMissing');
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
