import { z } from 'zod';

/** Without characters that are easily confused: 0 and O, 1, I and L. */
const CHARACTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const LENGTH = 6;

export const joinCodeSchema = z.string().regex(new RegExp(`^[${CHARACTERS}]{${LENGTH}}$`));

/** @param random Returns a random whole number from 0 up to (not including) the limit. */
export function createJoinCode(random: (limit: number) => number): string {
    return Array.from({ length: LENGTH }, () => CHARACTERS[random(CHARACTERS.length)]).join('');
}

/** Upper and lower case as well as spaces do not matter. Returns null if it cannot be a code. */
export function readJoinCode(input: string): string | null {
    return joinCodeSchema.safeParse(input.replace(/\s/g, '').toUpperCase()).data ?? null;
}
