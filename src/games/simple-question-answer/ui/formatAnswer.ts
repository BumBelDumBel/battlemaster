import { formatNumber, formatRounded } from '@/domain/numbers/numberFormat.ts';
import { unitSymbol } from '@/domain/numbers/units.ts';
import type { GivenAnswer } from '../logic/round.ts';
import type { AnswerType, Round } from '../logic/schema.ts';

function withUnit(number: string, answerType: AnswerType, unit: string | undefined): string {
    if (answerType.type !== 'estimation') return number;
    const symbol = unitSymbol(answerType.unitType, answerType.unitType === 'custom' ? answerType.unit : unit);
    return symbol ? `${number} ${symbol}` : number;
}

/** An answer exactly as it was entered by the player. */
export function formatGiven(answer: GivenAnswer, answerType: AnswerType): string {
    return 'text' in answer ? answer.text : withUnit(formatNumber(answer.value), answerType, answer.unit);
}

/** A value that was converted into the unit of the solution. */
export function formatConverted(value: number, answerType: AnswerType): string {
    return withUnit(
        formatRounded(value),
        answerType,
        answerType.type === 'estimation' ? answerType.unit : undefined,
    );
}

/** How far an estimation is off, with a sign that says in which direction. */
export function formatDifference(value: number, answerType: AnswerType): string {
    return `${value > 0 ? '+' : ''}${formatConverted(value, answerType)}`;
}

export function formatSolution({ answer, answerType }: Pick<Round, 'answer' | 'answerType'>): string {
    if (typeof answer !== 'number') return answer ?? '';
    return withUnit(
        formatNumber(answer),
        answerType,
        answerType.type === 'estimation' ? answerType.unit : undefined,
    );
}
