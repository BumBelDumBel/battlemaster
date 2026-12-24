import { z } from 'zod';

export const USERNAME_MAX_LENGTH = 20;

export const usernameSchema = z.string().trim().min(1).max(USERNAME_MAX_LENGTH);

export function isSameUsername(a: string, b: string): boolean {
    return a.trim().toLowerCase() === b.trim().toLowerCase();
}
