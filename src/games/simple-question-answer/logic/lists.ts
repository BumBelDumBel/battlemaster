import { z } from 'zod';
import { findEntry, textKey } from '@/domain/texts/matching.ts';
import type { Count } from './counting.ts';
import type { Answers } from './judging.ts';
import type { GivenAnswer } from './round.ts';
import type { Solution } from './schema.ts';
import type { CountPoints } from './settings.ts';

/** Answers that consist of several texts, for `nameMany`. Each text is right or wrong on its own. */

/** How many correct answers a list can have. */
export const MAX_ENTRIES = 200;
/** How many answers a player can give. */
export const MAX_TEXTS = 100;

/**
 * What the host has decided about a text: the position of the entry that it belongs to, or whether it is right or
 * wrong.
 */
export type Verdict = number | boolean;
/** By the key of the text, so that they apply to everyone who has typed the same. */
export type Verdicts = Readonly<Record<string, Verdict>>;

/** The result for a single part of an answer. */
export const partSchema = z.object({
    /**
     * A text is `repeated` if the player has already given another one for the same entry, and `open` as long as
     * nobody has decided about it.
     */
    result: z.enum(['right', 'wrong', 'repeated', 'open', 'empty']),
    /** The position in the list. Missing if the text is wrong, or right without being there. */
    entry: z.int().min(0).optional(),
});
export type Part = z.infer<typeof partSchema>;

export const entriesOf = (answer: Solution | undefined): readonly string[] =>
    Array.isArray(answer) ? answer : [];

/** What counts for a text. Undefined if the app does not know it, and the host has not decided yet. */
export function verdictOf(entries: readonly string[], text: string, verdicts: Verdicts): Verdict | undefined {
    return verdicts[textKey(text)] ?? findEntry(entries, text) ?? undefined;
}

/** At the end, everything that the host has not decided about is wrong. Before, it can still be left open. */
export function judgeTexts(
    entries: readonly string[],
    texts: readonly string[],
    verdicts: Verdicts,
    undecided: 'open' | 'wrong' = 'wrong',
): Part[] {
    const found = new Set<number>();
    return texts.map((text) => {
        const verdict = verdictOf(entries, text, verdicts);
        if (verdict === undefined) return { result: undecided };
        if (typeof verdict === 'boolean') return { result: verdict ? 'right' : 'wrong' };
        if (found.has(verdict)) return { result: 'repeated', entry: verdict };
        found.add(verdict);
        return { result: 'right', entry: verdict };
    });
}

export function countParts(parts: readonly Part[]): Count {
    const count = (wanted: Part['result']) => parts.filter(({ result }) => result === wanted).length;
    return { right: count('right'), wrong: count('wrong') };
}

export interface UnknownText {
    key: string;
    /** As it was typed by the first player. */
    text: string;
    playerIds: readonly string[];
}

/** Everything that is not in the list, each text only once. */
export function unknownTexts(entries: readonly string[], answers: Answers): UnknownText[] {
    const found = new Map<string, { text: string; playerIds: string[] }>();
    for (const [playerId, answer] of Object.entries(answers)) {
        if (!('texts' in answer)) continue;
        for (const text of answer.texts) {
            if (findEntry(entries, text) !== null) continue;
            const known = found.get(textKey(text));
            if (known) known.playerIds.push(playerId);
            else found.set(textKey(text), { text, playerIds: [playerId] });
        }
    }
    return [...found].map(([key, unknown]) => ({ key, ...unknown }));
}

/** Only then, a wrong answer costs something. */
export const punishesWrong = ({ strategy }: Pick<CountPoints, 'strategy'>) =>
    strategy === 'risky' || strategy === 'full';

/**
 * What counts at the end, or null if there is nothing. The text that is still in the field does not count if an
 * unfinished word would cost points.
 */
export function finishTexts(
    { texts, unfinished = '' }: Extract<GivenAnswer, { texts: unknown }>,
    points: Pick<CountPoints, 'strategy'>,
): GivenAnswer | null {
    const last = unfinished.trim();
    const all = last && !punishesWrong(points) ? [...texts, last] : texts;
    const keys = new Set<string>();
    const different = all.filter((text) => {
        const key = textKey(text);
        if (keys.has(key)) return false;
        keys.add(key);
        return true;
    });
    return different.length > 0 ? { texts: different.slice(0, MAX_TEXTS) } : null;
}
