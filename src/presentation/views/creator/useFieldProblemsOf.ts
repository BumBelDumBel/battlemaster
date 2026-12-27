import { useState } from 'react';
import type { Problem } from '@/application/battle/findProblems.ts';
import type { Draft } from '@/application/editing/draft.ts';
import type { FieldProblems } from '../../state/fieldProblems.ts';
import { useTexts } from '../../i18n/texts.ts';
import { useProblemText } from '../ProblemList.tsx';
import { allPageIds, pageId, placeOf } from './problemPlaces.ts';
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

    const remember = (id: string) => {
        setKnown((current) => (current.has(id) ? current : new Set(current).add(id)));
    };

    const textOf = (problem: Problem, page: Selection) => {
        const text = problemText(problem);
        return problem.gameIndex !== null && page.page === 'general'
            ? `${t('problems.inGame', { game: problem.gameIndex + 1 })}: ${text}`
            : text;
    };

    return {
        rememberPage: (page: Selection) => remember(pageId(page)),
        fieldsOf(page: Selection): FieldProblems {
            const id = pageId(page);
            return {
                find(field) {
                    const shown = problems.filter(
                        (problem) =>
                            problem.field === field &&
                            pageId(placeOf(problem, draft)) === id &&
                            (!problem.unfilled || known.has(id) || known.has(`${id}/${field}`)),
                    );
                    if (shown.length === 0) return null;
                    return {
                        severity: shown.some(({ severity }) => severity === 'error') ? 'error' : 'warning',
                        messages: [...new Set(shown.map((problem) => textOf(problem, page)))],
                    };
                },
                touch: (field) => remember(`${id}/${field}`),
            };
        },
    };
}
