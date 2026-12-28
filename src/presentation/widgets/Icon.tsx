const PATHS = {
    back: 'M15 5l-7 7 7 7',
    settings:
        'M10.36 4.89L10.61 2.10L13.39 2.10L13.64 4.89L15.87 5.81L18.02 4.01L19.99 5.98L18.19 8.13L19.11 10.36L21.90 10.61L21.90 13.39L19.11 13.64L18.19 15.87L19.99 18.02L18.02 19.99L15.87 18.19L13.64 19.11L13.39 21.90L10.61 21.90L10.36 19.11L8.13 18.19L5.98 19.99L4.01 18.02L5.81 15.87L4.89 13.64L2.10 13.39L2.10 10.61L4.89 10.36L5.81 8.13L4.01 5.98L5.98 4.01L8.13 5.81zM12 8.700a3.300 3.300 0 1 0 0 6.600 3.300 3.300 0 0 0 0-6.600z',
    volume: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11',
    muted: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    close: 'M6 6l12 12M18 6L6 18',
    banned: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM6.500 6.500l11 11',
    check: 'M5 12.500l4.500 4.500L19 7.500',
    play: 'M8 5.500v13l10.500-6.500z',
    stop: 'M7 7h10v10H7z',
    restart: 'M5 12a7 7 0 1 0 2.300-5.200M5 4v4h4',
    undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
    redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
    copy: 'M9 9h10v11H9zM15 9V4H5v11h4',
    duplicate: 'M9 9h10v11H9zM15 9V4H5v11h4M14 12v5M11.500 14.500h5',
    inherit: 'M9 4h6v5H9zM3 15h6v5H3zM15 15h6v5h-6zM12 9v3M6 15v-3h12v3',
    delete: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13M10.500 11v5.500M13.500 11v5.500',
    up: 'M6 15l6-6 6 6',
    down: 'M6 9l6 6 6-6',
    download: 'M12 4v11M7 10.500l5 5 5-5M5 20h14',
    shuffle:
        'M4 7h3c5 0 5 10 10 10h3M4 17h3c2 0 3.200-1.600 4.200-3.500M14.500 8.500C15.200 7.600 16 7 17 7h3M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500',
    warning: 'M12 4L2.500 20h19zM12 10v4.500M12 17v.500',
    file: 'M6 3.500h8L18.500 8v12.500H6zM14 3.500V8h4.500',
    fileMissing: 'M6 3.500h8L18.500 8v12.500H6zM14 3.500V8h4.500M9.500 12l5 5M14.500 12l-5 5',
    offline:
        'M4 4l16 16M8 8.700A9 9 0 0 0 4.500 11M12 7c3 0 5.600 1.500 7.500 4M9 14.500a4.500 4.500 0 0 1 4-1.300M12 18.500v.500',
    clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.500l3 2',
    trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 5.500H4.500c0 3 1.500 4.500 3.700 4.800M16 5.500h3.500c0 3-1.500 4.500-3.700 4.800M12 14v4M8 20h8M9.500 20c0-1.500 1-2 2.500-2s2.500.500 2.500 2',
    audio: 'M9 18a2.500 2.500 0 1 1-2.500-2.500A2.500 2.500 0 0 1 9 18zM9 18V6l10-2v12M19 16a2.500 2.500 0 1 1-2.500-2.500A2.500 2.500 0 0 1 19 16z',
    image: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15 9.200v.100',
    video: 'M4 6h11v12H4zM15 11l5-3v8l-5-3',
    table: 'M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14',
    drag: 'M9 6v.100M15 6v.100M9 12v.100M15 12v.100M9 18v.100M15 18v.100',
} as const;

export type IconName = keyof typeof PATHS;

/** Decorative. Whatever it means has to be written next to it, or be the label of the button. */
export function Icon({ name, className }: { name: IconName; className?: string | undefined }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            width="1.3em"
            height="1.3em"
            fill="none"
            stroke="currentColor"
            strokeWidth={name === 'drag' ? 3 : 2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
        >
            <path d={PATHS[name]} />
        </svg>
    );
}
