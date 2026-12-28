/** Calendar dates from year 1 to 9999, written as `YYYY-MM-DD`. */

export const FIRST_DATE = '0001-01-01';
export const LAST_DATE = '9999-12-31';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Null if the text is not a date that exists. */
function parseDate(text: string): Date | null {
    const [, year = 0, month = 0, day = 0] = (/^(\d{4})-(\d\d)-(\d\d)$/.exec(text) ?? []).map(Number);
    const date = new Date(0);
    // The constructor would treat the years 0 to 99 as 1900 to 1999.
    date.setUTCFullYear(year, month - 1, day);
    // Days that do not exist lead to another month.
    const exists = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
    return year >= 1 && exists ? date : null;
}

export function isDate(text: string): boolean {
    return parseDate(text) !== null;
}

/** How many days the first date is after the second one. Negative if it is before. */
export function daysBetween(date: string, other: string): number {
    const [a, b] = [parseDate(date), parseDate(other)];
    return a && b ? Math.round((a.getTime() - b.getTime()) / DAY_MS) : NaN;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
});

/** E.g. `24 December 2026`. */
export function formatDate(text: string): string {
    const date = parseDate(text);
    return date ? dateFormat.format(date) : text;
}
