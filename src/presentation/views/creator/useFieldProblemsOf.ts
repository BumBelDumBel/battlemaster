import { useState } from 'react';
import type { Problem } from '@/application/battle/findProblems.ts';
import type { Draft } from '@/application/editing/draft.ts';
import type { FieldProblems } from '../../state/fieldProblems.ts';
import { useTexts } from '../../i18n/texts.ts';
import { useProblemPlace, useProblemText } from '../ProblemList.tsx';
import { allPageIds, pageId, placeOf, singlePageIds } from './problemPlaces.ts';
import type { Selection } from './selection.ts';

/**
 * Decides which problems are already shown at their fields. In something new, an empty field is only
 * marked after the user has left it, or has come back to the page.
 */
export function useFieldProblemsOf(draft: Draft, problems: readonly Problem[], isNew: boolean) {
    const t = useTexts();
    const problemText = useProblemText();
    /** Ids of pages that are not new anymore, and of single fields. */
    const [known, setKnown] = useState<ReadonlySet<string>>(() => new Set(isNew ? [] : allPageIds(draft)));

    const remember = (ids: readonly string[]) => {
        setKnown((current) => (ids.every((id) => current.has(id)) ? current : new Set([...current, ...ids])));
    };

    const problemPlace = useProblemPlace();
    const textOf = (problem: Problem, page: Selection) => {
        const text = problemText(problem);
        return problem.gameIndex !== null && page.page === 'general'
            ? `${problemPlace(problem)}: ${text}`
            : text;
    };

    /** Every text only once. If several rounds are edited together, it says how many are affected. */
    const summarize = (texts: readonly string[], hasSeveralRounds: boolean) =>
        [...new Set(texts)].map((text) => {
            const count = texts.filter((other) => other === text).length;
            return hasSeveralRounds ? t('creator.affectedRounds', { text, count }) : text;
        });

    return {
        rememberPage: (page: Selection) => remember(singlePageIds(page)),
        fieldsOf(page: Selection): FieldProblems {
            const ids = singlePageIds(page);
            return {
                find(field) {
                    // If one of several rounds is marked, all affected ones have to be counted.
                    const isKnown = ids.some((id) => known.has(id) || known.has(`${id}/${field}`));
                    const shown = problems.filter(
                        (problem) =>
                            problem.field === field &&
                            (!problem.unfilled || isKnown) &&
                            ids.includes(pageId(placeOf(problem, draft))),
                    );
                    if (shown.length === 0) return null;
                    return {
                        severity: shown.some(({ severity }) => severity === 'error') ? 'error' : 'warning',
                        messages: summarize(
                            shown.map((problem) => textOf(problem, page)),
                            ids.length > 1,
                        ),
                    };
                },
                touch: (field) => remember(ids.map((id) => `${id}/${field}`)),
            };
        },
    };
}
