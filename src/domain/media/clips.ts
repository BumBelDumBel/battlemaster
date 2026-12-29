import { z } from 'zod';

/**
 * Videos and audios that are controlled by the host for everyone. The state only describes since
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
});

/** By the id of the clip. A clip that is missing here has not been started yet. */
export const clipsSchema = z.record(z.string(), clipSchema);

export type Clip = z.infer<typeof clipSchema>;
export type Clips = Readonly<Record<string, Clip>>;

export const CLIP_AT_START: Clip = { playing: false, position: 0, since: 0 };

export type ClipCommand = 'play' | 'stop' | 'restart' | 'ended';

export function clipPosition(clip: Clip, now: number): number {
    return clip.playing ? clip.position + Math.max(0, now - clip.since) / 1000 : clip.position;
}

function stop(clip: Clip, now: number): Clip {
    return clip.playing ? { playing: false, position: clipPosition(clip, now), since: now } : clip;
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

/** Only one clip can play at a time, so starting one stops all others. */
export function controlClip(clips: Clips, id: string, command: ClipCommand, now: number): Clips {
    const clip = clips[id] ?? CLIP_AT_START;
    switch (command) {
        case 'play':
            if (clip.playing) return clips;
            return {
                ...stopAllClips(clips, now),
                [id]: { playing: true, position: clip.ended ? 0 : clip.position, since: now },
            };
        case 'restart':
            return { ...stopAllClips(clips, now), [id]: { playing: true, position: 0, since: now } };
        case 'stop':
            return clip.playing ? { ...clips, [id]: stop(clip, now) } : clips;
        case 'ended':
            return clip.playing ? { ...clips, [id]: { ...stop(clip, now), ended: true } } : clips;
    }
}
