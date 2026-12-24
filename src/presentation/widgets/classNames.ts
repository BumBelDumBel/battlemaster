/** Combines class names, leaving out everything that is not set. */
export function classNames(...names: (string | false | null | undefined)[]): string {
    return names.filter(Boolean).join(' ');
}
