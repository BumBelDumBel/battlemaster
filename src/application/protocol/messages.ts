import { z } from 'zod';
import { usernameSchema } from '@/domain/players/username.ts';
import { battleViewSchema } from './battleView.ts';

/** Has to be increased whenever messages change in an incompatible way. */
export const PROTOCOL_VERSION = 10;

const MAX_MESSAGE_LENGTH = 1_000_000;

export const refusalSchema = z.enum([
    'battleFull',
    'battleRunning',
    'usernameTaken',
    'removed',
    'differentVersion',
]);

const playerMessageSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('join'),
        protocolVersion: z.number(),
        playerId: z.string().min(1).max(100),
        name: usernameSchema,
        /** Different for each tab, and after each reload. */
        pageId: z.string().min(1).max(100),
        /** Increases with each attempt of the page, because an older one can arrive after a newer one. */
        attempt: z.number(),
    }),
    z.object({ type: z.literal('fileLoaded'), fingerprint: z.string() }),
    z.object({ type: z.literal('ready'), ready: z.boolean() }),
    z.object({
        type: z.literal('gameAction'),
        /** Late messages must not end up in the next round. */
        gameIndex: z.number(),
        roundIndex: z.number(),
        action: z.unknown(),
    }),
    z.object({ type: z.literal('pong'), id: z.number() }),
    z.object({ type: z.literal('leave') }),
]);

const hostMessageSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('accepted'), fingerprint: z.string() }),
    z.object({ type: z.literal('refused'), reason: refusalSchema }),
    /** The host is asked whether this is a returning player. */
    z.object({ type: z.literal('waitForHost') }),
    z.object({ type: z.literal('state'), hostTime: z.number(), view: battleViewSchema }),
    z.object({ type: z.literal('ping'), id: z.number(), average: z.number().nullable() }),
    z.object({ type: z.literal('removed') }),
    /** The same player has connected again, e.g. in another tab. */
    z.object({ type: z.literal('replaced') }),
    z.object({ type: z.literal('closed') }),
]);

export type Refusal = z.infer<typeof refusalSchema>;
export type PlayerMessage = z.infer<typeof playerMessageSchema>;
export type HostMessage = z.infer<typeof hostMessageSchema>;

function read<T>(schema: z.ZodType<T>, text: string): T | null {
    if (text.length > MAX_MESSAGE_LENGTH) return null;
    try {
        return schema.safeParse(JSON.parse(text)).data ?? null;
    } catch {
        return null;
    }
}

/** Returns null for invalid messages. */
export const readPlayerMessage = (text: string) => read(playerMessageSchema, text);
export const readHostMessage = (text: string) => read(hostMessageSchema, text);
export const writeMessage = (message: PlayerMessage | HostMessage) => JSON.stringify(message);

const versionSchema = z.object({ type: z.literal('join'), protocolVersion: z.number() });

/** Works for messages of any version, as long as `join` and `refused` never change their basic shape. */
export function isJoinFromOtherVersion(text: string): boolean {
    const join = read(versionSchema, text);
    return join !== null && join.protocolVersion !== PROTOCOL_VERSION;
}
