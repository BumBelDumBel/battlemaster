/** Everything about how numbers are written and typed in the app, e.g. `1 234 567.89`. */

const COMPLETE_NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;
const UNFINISHED_NUMBER = /^-?\d*\.?\d*$/;

/** A double cannot represent more digits reliably. */
const MAX_SIGNIFICANT_DIGITS = 15;
const MAX_LENGTH = 40;

const plainFormat = new Intl.NumberFormat('en-US', { useGrouping: false, maximumFractionDigits: 100 });

function groupThousands(text: string): string {
    const [whole = '', ...fraction] = text.split('.');
    const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ' ');
    return [grouped, ...fraction].join('.');
}

/** Only years are written without grouping. */
export function formatNumber(value: number, isGrouped = true): string {
    const plain = plainFormat.format(value === 0 ? 0 : value);
    return isGrouped ? groupThousands(plain) : plain;
}

/** Calculated values beyond this would be a long row of zeros. */
const LARGEST_WRITTEN_OUT = 1e15;
const SMALLEST_WRITTEN_OUT = 1e-6;
const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

function formatScientific(value: number): string {
    const [digits = '', exponent = ''] = value.toExponential(2).split('e');
    const raised = exponent
        .replace('+', '')
        .replace('-', '⁻')
        .replace(/\d/g, (digit) => SUPERSCRIPTS[Number(digit)] ?? '');
    return `${Number(digits)} × 10${raised}`;
}

/** For calculated values. Has two decimal places, or more if there would be nothing left but zero. */
export function formatRounded(value: number): string {
    const size = Math.abs(value);
    if (size >= LARGEST_WRITTEN_OUT || (size > 0 && size < SMALLEST_WRITTEN_OUT))
        return formatScientific(value);
    const rounded = Number(value.toFixed(2));
    return formatNumber(rounded === 0 ? Number(value.toPrecision(2)) : rounded);
}

/** Reads a number as it is written in the app. Returns null if the text is not a finished number. */
export function parseNumber(text: string): number | null {
    const compact = text.replace(/\s/g, '');
    if (!COMPLETE_NUMBER.test(compact)) return null;
    const value = Number(compact);
    return Number.isFinite(value) ? value : null;
}

function countSignificantDigits(text: string): number {
    const digits = text.replace(/[^\d.]/g, '');
    const withoutLeadingZeros = digits.replace('.', '').replace(/^0+/, '');
    return digits.includes('.') ? withoutLeadingZeros.length : withoutLeadingZeros.replace(/0+$/, '').length;
}

/** How many digits a number has behind the dot. */
export function countDecimals(value: number): number {
    return formatNumber(value).split('.')[1]?.length ?? 0;
}

export type NumberEdit =
    | { accepted: true; text: string; cursor: number }
    | { accepted: false; reason: 'comma' | 'decimals' | 'invalid' };

/**
 * Checks and groups the text of a number field after it was changed by the user.
 * The cursor stays behind the same digit as before, even if spaces were added or removed.
 */
export function editNumber(
    text: string,
    cursor: number,
    maxDecimals = Infinity,
    isGrouped = true,
): NumberEdit {
    if (text.includes(',')) return { accepted: false, reason: 'comma' };
    const compact = text.replace(/\s/g, '');
    if (
        !UNFINISHED_NUMBER.test(compact) ||
        compact.length > MAX_LENGTH ||
        countSignificantDigits(compact) > MAX_SIGNIFICANT_DIGITS
    ) {
        return { accepted: false, reason: 'invalid' };
    }
    const decimals = compact.split('.')[1];
    if (decimals !== undefined && (maxDecimals === 0 || decimals.length > maxDecimals)) {
        return { accepted: false, reason: 'decimals' };
    }

    const grouped = isGrouped ? groupThousands(compact) : compact;
    let charactersLeft = text.slice(0, cursor).replace(/\s/g, '').length;
    let newCursor = 0;
    while (charactersLeft > 0) {
        if (grouped[newCursor] !== ' ') charactersLeft--;
        newCursor++;
    }
    return { accepted: true, text: grouped, cursor: newCursor };
}
