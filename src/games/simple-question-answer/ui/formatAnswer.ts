import { formatDistance, formatPlace } from '@/domain/geo/format.ts';
import { normalizeColor } from '@/domain/numbers/colors.ts';
import { formatDate } from '@/domain/numbers/dates.ts';
import { formatNumber, formatRounded } from '@/domain/numbers/numberFormat.ts';
import { nameOfEntry } from '@/domain/texts/matching.ts';
import { unitSymbol } from '@/domain/numbers/units.ts';
import { filledAnswers } from '../logic/editing.ts';
import { startOrderOf } from '../logic/order.ts';
import { countGiven, type GivenAnswer } from '../logic/round.ts';
import {
    answerKindOf,
    isYear,
    isYesNo,
    spotTargetOf,
    targetOf,
    type AnswerType,
    type OrderType,
    type Round,
    type Solution,
} from '../logic/schema.ts';
import { useGameTexts } from './texts.ts';

/** The answers of a multiple choice question are called A, B, C, ... */
export function optionLetter(index: number): string {
    return String.fromCharCode(65 + index);
}

/** An item is called by its position in the order that everyone starts with. */
export function itemLetter(answerType: OrderType, item: number): string {
    return optionLetter(startOrderOf(answerType).indexOf(item));
}

function withUnit(number: string, answerType: AnswerType, unit: string | undefined): string {
    if (!('unitType' in answerType)) return number;
    const symbol = unitSymbol(answerType.unitType, answerType.unitType === 'custom' ? answerType.unit : unit);
    return symbol ? `${number} ${symbol}` : number;
}

const unitOfSolution = (answerType: AnswerType) => ('unitType' in answerType ? answerType.unit : undefined);

/** Years are the only numbers without grouping. */
export function formatValue(value: number, answerType: AnswerType): string {
    return formatNumber(value, !isYear(answerType));
}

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
            if ('order' in answer) {
                return answerType.type === 'order'
                    ? answer.order.map((item) => itemLetter(answerType, item)).join(' ')
                    : '';
            }
            // The distance says more, see `Bubbles`.
            if ('x' in answer) return t('play.pinPlaced');
            if ('cells' in answer) return t('field.given', { count: countGiven(answer) });
            if ('texts' in answer) return t('list.given', { count: answer.texts.length });
            if ('choices' in answer) return answer.choices.map(optionLetter).join(', ');
            return withUnit(formatValue(answer.value, answerType), answerType, answer.unit);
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
            if (answerType.type === 'order') {
                return answerType.items
                    .map(({ text = '', detail = '' }, item) => {
                        const details = detail.trim() && `(${detail.trim()})`;
                        return [`${itemLetter(answerType, item)}:`, text.trim(), details]
                            .filter((part) => part !== '')
                            .join(' ');
                    })
                    .join('\n');
            }
            if (answerType.type === 'field') {
                return answerType.cells.map((cell) => nameOfEntry(cell.answer)).join(', ');
            }
            if (answerType.type === 'nameMany') {
                return filledAnswers(answer).map(nameOfEntry).join(', ') || t('list.noEntries');
            }
            if (Array.isArray(answer)) return filledAnswers(answer).join('\n');
            if (typeof answer === 'number') {
                return withUnit(formatValue(answer, answerType), answerType, unitOfSolution(answerType));
            }
            const target = targetOf(answer);
            if (target?.name?.trim()) return target.name.trim();
            if (target) return target.type === 'point' ? formatPlace(target) : t('play.area');
            const spot = spotTargetOf(answer);
            if (spot?.name?.trim()) return spot.name.trim();
            if (spot) return t(spot.type === 'point' ? 'play.spot' : 'play.area');
            return text(typeof answer === 'string' ? answer : '', answerType);
        },

        /** A number without its unit. */
        value: (value: number): string => formatNumber(value),

        /** How far a guess can be off. */
        tolerance: (value: number, answerType: AnswerType): string => {
            const text = isYear(answerType)
                ? t('tolerance.years', { count: value })
                : withUnit(formatNumber(value), answerType, unitOfSolution(answerType));
            return `± ${text}`;
        },

        /** Everything that is close enough. */
        range: ([low, high]: readonly [number, number], answerType: AnswerType): string => {
            const text = (value: number) =>
                withUnit(formatValue(value, answerType), answerType, unitOfSolution(answerType));
            return low === high ? text(low) : t('tolerance.range', { from: text(low), to: text(high) });
        },

        /** How far an answer is off, and in which direction. */
        difference: (value: number, answerType: AnswerType): string => {
            if (answerType.type === 'map') {
                return value === 0 ? t('play.hit') : t('play.off', { value: formatDistance(value) });
            }
            if (answerType.type === 'imagePin') {
                return value === 0 ? t('play.hit') : t('play.off', { value: `${formatRounded(value)} %` });
            }
            if (value === 0) return t('play.exact');
            if (answerType.type === 'color') return t('play.distance', { value: formatRounded(value) });
            if (answerKindOf(answerType) === 'date') {
                const values = { count: Math.abs(value) };
                return value > 0 ? t('play.daysLate', values) : t('play.daysEarly', values);
            }
            if (isYear(answerType)) {
                const values = { count: Math.abs(value) };
                return value > 0 ? t('play.yearsLate', values) : t('play.yearsEarly', values);
            }
            const sign = value > 0 ? '+' : '';
            return t('play.off', { value: `${sign}${formatConverted(value, answerType)}` });
        },
    };
}
