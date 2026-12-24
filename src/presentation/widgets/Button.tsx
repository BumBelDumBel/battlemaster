import type { ComponentProps } from 'react';
import styles from './Button.module.css';
import { classNames } from './classNames.ts';
import { Icon, type IconName } from './Icon.tsx';

interface ButtonProps extends ComponentProps<'button'> {
    look?: 'normal' | 'primary' | 'correct' | 'wrong';
    size?: 'normal' | 'large';
    icon?: IconName;
}

export function Button({
    look = 'normal',
    size = 'normal',
    icon,
    className,
    children,
    ...rest
}: ButtonProps) {
    return (
        <button
            type="button"
            className={classNames(
                styles.button,
                look !== 'normal' && styles[look],
                size === 'large' && styles.large,
                'bm-button',
                className,
            )}
            data-look={look}
            {...rest}
        >
            {icon && <Icon name={icon} />}
            {children}
        </button>
    );
}

interface IconButtonProps extends Omit<ComponentProps<'button'>, 'children'> {
    icon: IconName;
    /** For screen readers, and as a tooltip. */
    label: string;
    small?: boolean;
}

export function IconButton({ icon, label, small, className, ...rest }: IconButtonProps) {
    return (
        <button
            type="button"
            className={classNames(styles.icon, small && styles.small, 'bm-icon-button', className)}
            aria-label={label}
            title={label}
            {...rest}
        >
            <Icon name={icon} />
        </button>
    );
}
