import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type KeyboardEvent,
    type MouseEvent as ReactMouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import styles from './ContextMenu.module.css';
import { Icon, type IconName } from './Icon.tsx';

export interface MenuEntry {
    icon: IconName;
    label: string;
    /** Possible in general, but not right now. */
    disabled?: boolean;
    /** For something that is probably clicked several times. */
    keepsOpen?: boolean;
    onSelect(): void;
}

export interface MenuContent {
    title: string;
    entries: readonly MenuEntry[];
}

/** Where the menu of the browser is needed, e.g. for pasting and for the spelling. */
const TEXT_FIELDS =
    'textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"]), [contenteditable]';

export function isInTextField(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest(TEXT_FIELDS) !== null;
}

interface Anchor {
    /** Changes with every opening. */
    id: number;
    x: number;
    y: number;
    /** What was clicked on. */
    target: string;
}

/** Remembers where a menu was opened. The menu itself is a `ContextMenu`, as long as there is an anchor. */
export function useMenuAnchor() {
    const [anchor, setAnchor] = useState<Anchor | null>(null);
    const lastId = useRef(0);

    const openAt = (event: ReactMouseEvent, target = '') => {
        // Something inside has its own menu, or needs the one of the browser.
        if (event.defaultPrevented || isInTextField(event.target)) return;
        event.preventDefault();
        const { left, bottom } = event.currentTarget.getBoundingClientRect();
        // Some browsers do not tell a position if it was opened with the keyboard.
        const hasPosition = event.clientX !== 0 || event.clientY !== 0;
        lastId.current += 1;
        setAnchor({
            id: lastId.current,
            x: hasPosition ? event.clientX : left,
            y: hasPosition ? event.clientY : bottom,
            target,
        });
    };
    /** Does nothing if the menu has been opened again somewhere else in the meantime. */
    const close = useCallback(
        (id: number) => setAnchor((current) => (current?.id === id ? null : current)),
        [],
    );
    return { anchor, openAt, close };
}

interface ContextMenuProps extends MenuContent {
    anchor: Anchor;
    onClose(id: number): void;
}

/** Needs the id of the anchor as its key, so that it starts again if it is opened somewhere else. */
export function ContextMenu({ anchor, title, entries, onClose }: ContextMenuProps) {
    const menu = useRef<HTMLDivElement>(null);
    const { id, x, y } = anchor;
    /** What gets the focus back. */
    const [focused] = useState(() => document.activeElement);

    useLayoutEffect(() => {
        const element = menu.current;
        if (!element) return;
        element.showPopover();
        // To the other side of the mouse if there is not enough space.
        const { offsetWidth: width, offsetHeight: height } = element;
        const place = (at: number, size: number, available: number) =>
            Math.max(0, at + size <= available ? at : at - size);
        element.style.left = `${place(x, width, window.innerWidth)}px`;
        element.style.top = `${place(y, height, window.innerHeight)}px`;
        element.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus();
    }, [x, y]);

    useEffect(() => {
        const closeOutside = ({ target }: PointerEvent) => {
            if (!(target instanceof Node && menu.current?.contains(target))) onClose(id);
        };
        // Before anything else can stop it.
        window.addEventListener('pointerdown', closeOutside, true);
        return () => window.removeEventListener('pointerdown', closeOutside, true);
    }, [id, onClose]);

    const close = () => {
        if (focused instanceof HTMLElement) focused.focus();
        onClose(id);
    };

    const onKeyDown = (event: KeyboardEvent) => {
        const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
        const current = items.findIndex((item) => item === document.activeElement);
        const next: Record<string, number | undefined> = {
            ArrowDown: (current + 1) % items.length,
            ArrowUp: (Math.max(current, 0) - 1 + items.length) % items.length,
            Home: 0,
            End: items.length - 1,
        };
        const index = next[event.key];
        if (event.key === 'Tab' || event.key === 'Escape') {
            close();
            // An enlarged picture must not get small as well.
            event.stopPropagation();
        } else if (index === undefined) return;
        else items[index]?.focus();
        event.preventDefault();
    };

    return createPortal(
        <div
            ref={menu}
            // On top of everything. With `auto`, releasing the mouse would close it in browsers that open the
            // menu as soon as the button is pressed.
            popover="manual"
            className={`${styles.menu} bm-context-menu`}
            role="menu"
            tabIndex={-1}
            aria-label={title}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={onKeyDown}
        >
            <p className={styles.title}>{title}</p>
            {entries.map(({ icon, label, disabled = false, keepsOpen = false, onSelect }) => (
                <button
                    key={label}
                    type="button"
                    role="menuitem"
                    className={styles.entry}
                    // Still gets the focus, so that it is not lost if the entry cannot be used anymore.
                    aria-disabled={disabled}
                    onClick={() => {
                        if (disabled) return;
                        // First, so that the focus is back before a popup opens.
                        if (!keepsOpen) close();
                        onSelect();
                    }}
                >
                    <Icon name={icon} />
                    {label}
                </button>
            ))}
        </div>,
        document.body,
    );
}
