import { formatDistance, formatPlace } from '@/domain/geo/format.ts';
import { normalizeColor } from '@/domain/numbers/colors.ts';
import { formatDate } from '@/domain/numbers/dates.ts';
import { formatNumber, formatRounded } from '@/domain/numbers/numberFormat.ts';
import { unitSymbol } from '@/domain/numbers/units.ts';
import { filledAnswers } from '../logic/editing.ts';
import type { GivenAnswer } from '../logic/round.ts';
import {
    answerKindOf,
    isYesNo,
    targetOf,
    type AnswerType,
    type Round,
    type Solution,
} from '../logic/schema.ts';
import { useGameTexts } from './texts.ts';

/** The answers of a multiple choice question are called A, B, C, ... */
export function optionLetter(index: number): string {
    return String.fromCharCode(65 + index);
}

function withUnit(number: string, answerType: AnswerType, unit: string | undefined): string {
    if (answerType.type !== 'estimation') return number;
    const symbol = unitSymbol(answerType.unitType, answerType.unitType === 'custom' ? answerType.unit : unit);
    return symbol ? `${number} ${symbol}` : number;
}

const unitOfSolution = (answerType: AnswerType) =>
    answerType.type === 'estimation' ? answerType.unit : undefined;

/** A value that was converted into the unit of the solution. */
export function formatConverted(value: number, answerType: AnswerType): string {
    return withUnit(formatRounded(value), answerType, unitOfSolution(answerType));
}

/** The color if the answer is one, to show it next to the text. */
export function colorOf(
    answer: Solution | GivenAnswer | undefined,
    answerType: AnswerType,
): string | undefined {
    if (answerType.type !== 'color' || answer === undefined) return undefined;
    const text = typeof answer === 'object' && 'text' in answer ? answer.text : answer;
    return typeof text === 'string' ? (normalizeColor(text) ?? undefined) : undefined;
}

/** Writes answers the way they are shown to everyone. */
export function useAnswerFormat() {
    const t = useGameTexts();

    const text = (value: string, answerType: AnswerType): string => {
        switch (answerKindOf(answerType)) {
            case 'date':
                return formatDate(value);
            case 'yesNo':
                return isYesNo(value) ? t(`answers.${value}`) : value;
            case 'color':
                return normalizeColor(value) ?? value;
            default:
                return value;
        }
    };

    return {
        /** An answer exactly as it was entered by the player. */
        given: (answer: GivenAnswer, answerType: AnswerType): string => {
            if ('text' in answer) return text(answer.text, answerType);
            if ('lat' in answer) return formatPlace(answer);
            if ('choices' in answer) return answer.choices.map(optionLetter).join(', ');
            return withUnit(formatNumber(answer.value), answerType, answer.unit);
        },

        /** With one line for each correct answer, if there can be several. */
        solution: ({ answer, answerType }: Pick<Round, 'answer' | 'answerType'>): string => {
            if (answerType.type === 'multipleChoice') {
                return answerType.options
                    .flatMap((option, index) =>
                        option.correct ? [`${optionLetter(index)}: ${option.text}`] : [],
                    )
                    .join('\n');
            }
            if (Array.isArray(answer)) return filledAnswers(answer).join('\n');
            if (typeof answer === 'number') {
                return withUnit(formatNumber(answer), answerType, unitOfSolution(answerType));
            }
            const target = targetOf(answer);
            if (target?.name?.trim()) return target.name.trim();
            if (target) return target.type === 'point' ? formatPlace(target) : t('play.area');
            return text(typeof answer === 'string' ? answer : '', answerType);
        },

        /** How far an answer is off, and in which direction. */
        difference: (value: number, answerType: AnswerType): string => {
            if (answerType.type === 'map') {
                return value === 0 ? t('play.hit') : t('play.off', { value: formatDistance(value) });
            }
            if (value === 0) return t('play.exact');
            if (answerType.type === 'color') return t('play.distance', { value: formatRounded(value) });
            if (answerKindOf(answerType) === 'date') {
                const values = { count: Math.abs(value) };
                return value > 0 ? t('play.daysLate', values) : t('play.daysEarly', values);
            }
            const sign = value > 0 ? '+' : '';
            return t('play.off', { value: `${sign}${formatConverted(value, answerType)}` });
        },
    };
}
