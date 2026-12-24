import { classNames } from './classNames.ts';

const COLORS = 8;

interface AvatarProps {
    /** Position of the player, or "host". Only decides about the color. */
    who: number | 'host';
    className?: string | undefined;
}

/** A generic figure. Later on, this is the place for the webcam. */
export function Avatar({ who, className }: AvatarProps) {
    const color = `var(--bm-color-avatar-${who === 'host' ? 'host' : (who % COLORS) + 1})`;
    return (
        <svg
            className={classNames('bm-avatar', className)}
            viewBox="0 0 100 84"
            fill={color}
            aria-hidden="true"
            focusable="false"
        >
            <circle cx="50" cy="30" r="20" />
            <path d="M10 84c0-20 16-30 40-30s40 10 40 30z" />
            {who === 'host' && (
                <path d="M43 57h14l-3 5 4 22H42l4-22z" style={{ fill: 'var(--bm-color-accent)' }} />
            )}
        </svg>
    );
}
