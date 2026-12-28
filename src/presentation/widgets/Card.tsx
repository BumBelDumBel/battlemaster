import type { ReactNode } from 'react';
import styles from './Card.module.css';
import { Icon, type IconName } from './Icon.tsx';

interface CardProps {
    icon: IconName;
    title: string;
    /** What the whole card is about, shown below the title. */
    hint?: string | undefined;
    /** Shown on the right side of the title. */
    actions?: ReactNode;
    children?: ReactNode;
}

/** Groups the fields of an editor that belong together. */
export function Card({ icon, title, hint, actions, children }: CardProps) {
    return (
        <div className={styles.card}>
            <div className={styles.head}>
                <span className={styles.icon}>
                    <Icon name={icon} />
                </span>
                <h3 className={styles.title}>{title}</h3>
                {actions}
            </div>
            {hint && <p className={styles.hint}>{hint}</p>}
            {children}
        </div>
    );
}

/** Fields next to each other, as wide as they need to be. */
export function FieldRow({ children }: { children: ReactNode }) {
    return <div className={styles.row}>{children}</div>;
}
