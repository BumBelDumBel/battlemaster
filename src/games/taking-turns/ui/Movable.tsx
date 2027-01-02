import type { ComponentProps } from 'react';
import { classNames } from '@/presentation/widgets/classNames.ts';
import styles from './Movable.module.css';
import type { Placing } from './usePlacing.ts';

interface MovableProps {
    label: string;
    /** See `usePlacing`. Undefined if it cannot be moved. */
    itemProps?: ReturnType<Placing['itemProps']>;
    /** What a click does instead, e.g. after the decision. */
    onClick?: (() => void) | undefined;
    children: ComponentProps<'div'>['children'];
}

/** Something on the board. For players, it is never a button. */
export function Movable({ label, itemProps, onClick, children }: MovableProps) {
    if (onClick) {
        return (
            <button
                type="button"
                className={classNames(styles.movable, styles.button)}
                aria-label={label}
                onClick={onClick}
            >
                {children}
            </button>
        );
    }
    return (
        <div className={styles.movable} {...(itemProps && { ...itemProps, 'aria-label': label })}>
            {children}
        </div>
    );
}
