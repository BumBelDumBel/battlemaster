import type { GameProblem } from '@/application/gameModules/gameLogic.ts';
import { normalizeColor } from '@/domain/numbers/colors.ts';
import { isDate } from '@/domain/numbers/dates.ts';
import { countDecimals, parseNumber } from '@/domain/numbers/numberFormat.ts';
import { isMeasured } from '@/domain/numbers/units.ts';
import { allowedUnitsOf, pickLimits } from './judging.ts';
import {
    answerKindOf,
    isYesNo,
    type AnswerKind,
    type Answering,
    type AnswerType,
    type AnswerTypeOf,
    type Game,
    type MediaPart,
    type QuestionPart,
    type Round,
    type Solution,
} from './schema.ts';
import { resolveSettings } from './settings.ts';

/** The order of the list. Points and timer are inherited. */
export const DEFAULT_ANSWER_TYPES: { [T in AnswerType['type']]: AnswerTypeOf<T> } = {
    buzzer: { type: 'buzzer', openAgain: true, bannedAfterWrong: true },
    multibuzzer: { type: 'multibuzzer' },
    input: { type: 'input' },
    estimation: { type: 'estimation', unitType: 'number', maxDecimals: 3 },
    yesNo: { type: 'yesNo' },
    multipleChoice: {
        type: 'multipleChoice',
        pick: 'one',
        options: [
            { text: '', correct: false },
            { text: '', correct: false },
        ],
    },
    color: { type: 'color' },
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
    /** Always a text, with one line for each answer of a list. If it does not fit in the end, it is left out. */
    answer: string;
    answerHint: string;
    answerType: AnswerType;
}

export function createRoundFromMedia(template: RoundTemplate, fileName: string, part: MediaPart): Round {
    const title = fileName.replace(/(?<=.)\.[^.]*$/, '');
    const fill = (text: string) => text.replaceAll(TITLE_PLACEHOLDER, () => title);
    const answerType = fillOptions(template.answerType, fill);
    const shortName = fill(template.shortName);
    const answer = readAnswer(answerKindOf(answerType), fill(template.answer));
    const answerHint = fill(template.answerHint);
    return {
        ...(shortName && { shortName }),
        question: createQuestion(fill(template.question), [part]),
        answerType,
        ...(answer !== null && { answer }),
        ...(answerHint && { answerHint }),
    };
}

function fillOptions(answerType: AnswerType, fill: (text: string) => string): AnswerType {
    if (answerType.type !== 'multipleChoice') return answerType;
    const options = answerType.options.map((option) => ({ ...option, text: fill(option.text) }));
    return { ...answerType, options };
}

/** The answers of a list without empty lines. */
export function filledAnswers(answer: Solution | undefined): string[] {
    return Array.isArray(answer) ? answer.filter((text) => text.trim() !== '') : [];
}

/** Turns a text into an answer, or null if it does not fit. */
function readAnswer(kind: AnswerKind, text: string): Solution | null {
    const trimmed = text.trim();
    switch (kind) {
        case 'text':
            return text === '' ? null : text;
        case 'list': {
            const lines = filledAnswers(text.split('\n'));
            return lines.length > 0 ? lines : null;
        }
        case 'number':
            return parseNumber(text);
        case 'date':
            return isDate(trimmed) ? trimmed : null;
        case 'color':
            return normalizeColor(trimmed);
        case 'yesNo': {
            const lower = trimmed.toLowerCase();
            return isYesNo(lower) ? lower : null;
        }
        case 'none':
            return null;
    }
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
    const kind = answerKindOf(answerType);
    if (answer === undefined || kind === answerKindOf(answering.answerType)) {
        return { ...answering, answerType };
    }
    // Several answers cannot become a single one.
    const texts = Array.isArray(answer) ? filledAnswers(answer) : [String(answer)];
    const converted = texts.length === 1 ? readAnswer(kind, texts[0] ?? '') : null;
    return { ...rest, answerType, ...(converted !== null && { answer: converted }) };
}

/** Each problem with the name of its field in the editor. */
const PROBLEMS = {
    questionMissing: { field: 'question', unfilled: true },
    answerMissing: { field: 'answer', unfilled: true },
    unitMissing: { field: 'unit', unfilled: true },
    noAllowedUnits: { field: 'allowedUnits', unfilled: false },
    optionMissing: { field: 'options', unfilled: true },
    correctOptionMissing: { field: 'options', unfilled: true },
    tooFewCorrectOptions: { field: 'options', unfilled: false },
    tooManyDecimals: { field: 'maxDecimals', unfilled: false, severity: 'warning' },
} as const satisfies Record<string, Omit<GameProblem, 'code' | 'roundIndex'>>;
type ProblemCode = keyof typeof PROBLEMS;

/** Problems that are only possible for certain answer types. */
function problemsOfType(game: Game, { answer, answerType }: Round): ProblemCode[] {
    if (answerType.type === 'multipleChoice') {
        const { options } = answerType;
        const correctCount = options.filter(({ correct }) => correct).length;
        const [minPicks] = pickLimits(answerType);
        return [
            ...(options.some(({ text }) => !text.trim()) ? ['optionMissing' as const] : []),
            ...(correctCount === 0
                ? ['correctOptionMissing' as const]
                : correctCount < minPicks
                  ? ['tooFewCorrectOptions' as const]
                  : []),
        ];
    }
    if (answerType.type !== 'estimation') return [];
    const { unitType, unit, maxDecimals = Infinity } = answerType;
    const canHit = typeof answer !== 'number' || countDecimals(answer) <= maxDecimals;
    const hasBonus = resolveSettings(game, answerType).points.bonus > 0;
    return [
        ...(unitType === 'custom' && !unit?.trim() ? ['unitMissing' as const] : []),
        ...(isMeasured(unitType) && allowedUnitsOf(answerType).length === 0
            ? ['noAllowedUnits' as const]
            : []),
        ...(!canHit && hasBonus ? ['tooManyDecimals' as const] : []),
    ];
}

function problemsOfRound(game: Game, round: Round): ProblemCode[] {
    const { question, answer, answerType } = round;
    const kind = answerKindOf(answerType);
    const needsAnswer = kind !== 'none' && kind !== 'list';
    const hasAnswer = typeof answer === 'string' ? answer.trim() !== '' : answer !== undefined;
    return [
        ...(question.some(({ value }) => value.trim()) ? [] : ['questionMissing' as const]),
        ...(needsAnswer && !hasAnswer ? ['answerMissing' as const] : []),
        ...problemsOfType(game, round),
    ];
}

export function findProblems(game: Game): GameProblem[] {
    return game.rounds.flatMap((round, roundIndex) =>
        problemsOfRound(game, round).map((code) => ({ code, roundIndex, ...PROBLEMS[code] })),
    );
}

export function listAssets(game: Game): string[] {
    const media = game.rounds.flatMap(({ question }) => question.filter(({ type }) => type !== 'text'));
    return [...new Set(media.map(({ value }) => value))];
}
