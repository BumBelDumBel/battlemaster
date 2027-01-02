import { spellingsOf, textKey } from '@/domain/texts/matching.ts';
import type { Answers } from './judging.ts';
import type { Part, UnknownText, Verdict, Verdicts } from './lists.ts';
import type { AnswerMedia, AnswerType, FieldCell, FieldType } from './schema.ts';

/** A grid of cells, where everyone writes an answer below each of them. Every cell is judged on its own. */

/** What the host decides applies to everyone who has written the same in this cell. */
export const cellKey = (cell: number, text: string) => `${cell}:${textKey(text)}`;

/** Whether the app recognizes it. */
export function isSolutionOf({ answer }: FieldCell, text: string): boolean {
    return spellingsOf(answer).some((spelling) => textKey(spelling) === textKey(text));
}

export function judgeCell(
    { cells }: FieldType,
    index: number,
    text: string | undefined,
    verdicts: Verdicts,
): Part {
    const cell = cells[index];
    if (!cell || text === undefined || text.trim() === '') return { result: 'empty' };
    const verdict: Verdict = verdicts[cellKey(index, text)] ?? isSolutionOf(cell, text);
    return { result: verdict === false ? 'wrong' : 'right' };
}

export function judgeCells(answerType: FieldType, texts: readonly string[], verdicts: Verdicts): Part[] {
    return texts.map((text, index) => judgeCell(answerType, index, text, verdicts));
}

/** Everything that was written in a cell, each text only once. */
export function textsInCell(index: number, answers: Answers): UnknownText[] {
    const found = new Map<string, { text: string; playerIds: string[] }>();
    for (const [playerId, answer] of Object.entries(answers)) {
        const text = 'cells' in answer ? (answer.cells[index] ?? '').trim() : '';
        if (text === '') continue;
        const key = cellKey(index, text);
        const known = found.get(key);
        if (known) known.playerIds.push(playerId);
        else found.set(key, { text, playerIds: [playerId] });
    }
    return [...found].map(([key, rest]) => ({ key, ...rest }));
}

/** Without spaces around the texts, or null if all cells are empty. */
export function finishCells(cells: readonly string[]): { cells: string[] } | null {
    const trimmed = cells.map((text) => text.trim());
    return trimmed.some((text) => text !== '') ? { cells: trimmed } : null;
}

/** The media of the solution of a cell have ids of their own. */
export const cellMediaId = (cell: number, index: number) => `c${cell}-${index}`;

interface CellMedia {
    id: string;
    cell: number;
    part: AnswerMedia;
}

export function cellMediaOf(answerType: AnswerType): CellMedia[] {
    if (answerType.type !== 'field') return [];
    return answerType.cells.flatMap(({ answerMedia = [] }, cell) =>
        answerMedia.map((part, index) => ({ id: cellMediaId(cell, index), cell, part })),
    );
}

/** The cells as they are shown, where the last row does not have to be full. */
export function rowsOf<T>(cells: readonly T[], columns: number): T[][] {
    return Array.from({ length: Math.ceil(cells.length / columns) }, (_, row) =>
        cells.slice(row * columns, (row + 1) * columns),
    );
}

/** Roughly how much space the grid has on a usual screen, in pixels. */
const FIELD_SPACE = { width: 1000, height: 460 };
/** Something smaller can hardly be recognized. It also contains the field for the answer. */
const MIN_CELL = { width: 110, height: 90 };

export function hasTinyCells({ cells, columns }: Pick<FieldType, 'cells' | 'columns'>): boolean {
    return (
        FIELD_SPACE.width / columns < MIN_CELL.width ||
        FIELD_SPACE.height / Math.ceil(cells.length / columns) < MIN_CELL.height
    );
}
