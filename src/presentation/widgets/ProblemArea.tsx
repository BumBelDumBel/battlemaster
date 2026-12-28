import type { ReactNode } from 'react';
import { useFieldProblem, type FieldProblem } from '../state/fieldProblems.ts';
import { classNames } from './classNames.ts';
import styles from './Fields.module.css';

export function ProblemMessages({ id, problem }: { id?: string; problem: FieldProblem }) {
    return (
        <div id={id} className={styles.problem} data-severity={problem.severity}>
            {problem.messages.map((message) => (
                <p key={message}>{message}</p>
            ))}
        </div>
    );
}

interface ProblemAreaProps {
    /** The name of the field. */
    name: string;
    className?: string | undefined;
    children?: ReactNode;
    /** Shown below. The problems are next to it, so that nothing moves when they are solved. */
    actions?: ReactNode;
}

/** Shows the problems of something that is more than a single input. */
export function ProblemArea({ name, className, children, actions }: ProblemAreaProps) {
    const { problem, attributes } = useFieldProblem(name);
    return (
        <div className={classNames(styles.area, className)} tabIndex={-1} {...attributes}>
            {children}
            {actions ? (
                <div className={styles.actions}>
                    {actions}
                    {problem && <ProblemMessages problem={problem} />}
                </div>
            ) : (
                problem && <ProblemMessages problem={problem} />
            )}
        </div>
    );
}
