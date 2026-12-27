import { createContext, use } from 'react';

export interface FieldProblem {
    severity: 'error' | 'warning';
    messages: readonly string[];
}

/** Lets the fields of an editor show their own problems, without passing them through every component. */
export interface FieldProblems {
    /** @param field The name of the field, as in the `field` of a problem. */
    find(field: string): FieldProblem | null;
    /** The user has left the field. From now on, it is also marked if it is empty. */
    touch(field: string): void;
}

export const FieldProblemsContext = createContext<FieldProblems>({
    find: () => null,
    touch: () => undefined,
});

export function useFieldProblem(field: string | undefined) {
    const { find, touch } = use(FieldProblemsContext);
    const problem = field === undefined ? null : find(field);
    return {
        problem,
        /** For the outermost element of the field. */
        attributes: {
            'data-field': field,
            'data-invalid': problem?.severity,
            onBlur: (event: React.FocusEvent<HTMLElement>) => {
                const isStillInside = event.currentTarget.contains(event.relatedTarget);
                if (field !== undefined && !isStillInside) touch(field);
            },
        },
    };
}
