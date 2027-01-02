import type { RefObject } from 'react';

/** For a map or picture that lies behind other components, which cover parts of it. */
export interface FreeSpace {
    /** Has the size of the part that is not covered by anything else. */
    main: RefObject<HTMLElement | null>;
    /** Another part, which is used if the content is larger there. */
    findOther?: (() => DOMRect | null) | undefined;
    /** Whatever decides about the size of the other part. */
    around?: string | undefined;
}

/** What is covered by other components at each side, in pixels. */
export type Covered = Record<'top' | 'right' | 'bottom' | 'left', number>;

/**
 * Measures what is around each free part, now and whenever something changes its size. Has to be called in a
 * normal effect, as the other components can come later in the page.
 */
export function observeFreeSpace(
    { main, findOther, around }: FreeSpace,
    container: HTMLElement | null,
    onMeasure: (covered: Covered[], container: DOMRect) => void,
): (() => void) | undefined {
    const inner = main.current;
    if (!inner || !container) return undefined;
    const measure = () => {
        const outer = container.getBoundingClientRect();
        const side = (value: number) => Math.max(Math.round(value), 0);
        const parts = [inner.getBoundingClientRect(), findOther?.() ?? null].filter((part) => part !== null);
        onMeasure(
            parts.map((part) => ({
                top: side(part.top - outer.top),
                right: side(outer.right - part.right),
                bottom: side(outer.bottom - part.bottom),
                left: side(part.left - outer.left),
            })),
            outer,
        );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    observer.observe(container);
    if (around) {
        for (const element of document.querySelectorAll(around)) observer.observe(element);
    }
    return () => observer.disconnect();
}
