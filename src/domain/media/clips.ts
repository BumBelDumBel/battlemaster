import { z } from 'zod';

/**
 * Videos, audios and images with effects that are controlled by the host for everyone. The state only describes since
 * when a clip is playing, so that everyone can calculate the current position on their own.
 */

export const clipSchema = z.object({
    playing: z.boolean(),
    /** Seconds from the start of the clip, at the time given by `since`. */
    position: z.number().min(0),
    /** Time of the host in milliseconds. */
    since: z.number(),
    /** It has reached its end, so that "play" starts it from the beginning. */
    ended: z.boolean().optional(),
    /** In seconds, if it is known. Then, it ends by itself. */
    length: z.number().positive().optional(),
    /** How much faster than usual it is playing. */
    speed: z.number().positive().optional(),
});

/** By the id of the clip. A clip that is missing here has not been started yet. */
export const clipsSchema = z.record(z.string(), clipSchema);

export type Clip = z.infer<typeof clipSchema>;
export type Clips = Readonly<Record<string, Clip>>;

export const CLIP_AT_START: Clip = { playing: false, position: 0, since: 0 };

export type ClipCommand = 'play' | 'stop' | 'restart' | 'ended';

export function clipPosition(clip: Clip, now: number): number {
    if (!clip.playing) return clip.position;
    const position = clip.position + (Math.max(0, now - clip.since) / 1000) * (clip.speed ?? 1);
    return Math.min(position, clip.length ?? Infinity);
}

/** In milliseconds. Null if it is not known, or not playing. */
function endOf({ playing, position, since, length, speed = 1 }: Clip): number | null {
    return playing && length !== undefined ? Math.ceil(since + ((length - position) / speed) * 1000) : null;
}

/** When the next clip ends by itself, or null. */
export function nextClipEnd(clips: Clips): number | null {
    const ends = Object.values(clips).flatMap((clip) => endOf(clip) ?? []);
    return ends.length > 0 ? Math.min(...ends) : null;
}

const hasEnded = (clip: Clip, now: number) => now >= (endOf(clip) ?? Infinity);

function stop(clip: Clip, now: number, isAtEnd = hasEnded(clip, now)): Clip {
    if (!clip.playing) return clip;
    const { length } = clip;
    return {
        playing: false,
        position: isAtEnd && length !== undefined ? length : clipPosition(clip, now),
        since: now,
        ...(length !== undefined && { length }),
        ...(isAtEnd && { ended: true }),
    };
}

/** Stops everything that has ended by itself. */
export function endClips(clips: Clips, now: number): Clips {
    if (now < (nextClipEnd(clips) ?? Infinity)) return clips;
    return Object.fromEntries(
        Object.entries(clips).map(([id, clip]) => [id, hasEnded(clip, now) ? stop(clip, now) : clip]),
    );
}

export function stopAllClips(clips: Clips, now: number, except: readonly string[] = []): Clips {
    const isStopped = ([id, clip]: [string, Clip]) => clip.playing && !except.includes(id);
    const entries = Object.entries(clips);
    if (!entries.some(isStopped)) return clips;
    return Object.fromEntries(
        entries.map((entry) => (isStopped(entry) ? [entry[0], stop(entry[1], now)] : entry)),
    );
}

/** Goes to another position. A clip that is playing continues from there. */
export function seekClip(clips: Clips, id: string, position: number, now: number): Clips {
    const { playing } = clips[id] ?? CLIP_AT_START;
    return { ...clips, [id]: { playing, position: Math.max(0, position), since: now } };
}

/** The rest runs out within this time. */
const FORWARD_SECONDS = 1.5;

/** Goes to the end quickly. Only possible if the length is known. */
export function forwardClip(clips: Clips, id: string, length: number, now: number): Clips {
    const clip = clips[id] ?? CLIP_AT_START;
    if (clip.ended) return clips;
    const position = clipPosition(clip, now);
    const speed = Math.max(1, (length - position) / FORWARD_SECONDS);
    return {
        ...stopAllClips(clips, now),
        [id]: { playing: true, position, since: now, length, speed },
    };
}

/** Only one clip can play at a time, so starting one stops all others. */
export function controlClip(
    clips: Clips,
    id: string,
    command: ClipCommand,
    now: number,
    /** Only if it ends by itself. */
    length?: number,
): Clips {
    const known = length === undefined ? {} : { length };
    const clip = clips[id] ?? CLIP_AT_START;
    switch (command) {
        case 'play':
            if (clip.playing) return clips;
            return {
                ...stopAllClips(clips, now),
                [id]: { playing: true, position: clip.ended ? 0 : clip.position, since: now, ...known },
            };
        case 'restart':
            return {
                ...stopAllClips(clips, now),
                [id]: { playing: true, position: 0, since: now, ...known },
            };
        case 'stop':
            return clip.playing ? { ...clips, [id]: stop(clip, now) } : clips;
        case 'ended':
            return clip.playing ? { ...clips, [id]: stop(clip, now, true) } : clips;
    }
}
