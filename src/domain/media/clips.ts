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

export function stopAllClips(clips: Clips, now: number): Clips {
    if (!Object.values(clips).some((clip) => clip.playing)) return clips;
    return Object.fromEntries(Object.entries(clips).map(([id, clip]) => [id, stop(clip, now)]));
}

/** Only one clip can play at a time, so starting one stops all others. */
export function controlClip(clips: Clips, id: string, command: ClipCommand, now: number): Clips {
    const clip = clips[id] ?? CLIP_AT_START;
    switch (command) {
        case 'play':
            if (clip.playing) return clips;
            return { ...stopAllClips(clips, now), [id]: { ...clip, playing: true, since: now } };
        case 'restart':
            return { ...stopAllClips(clips, now), [id]: { playing: true, position: 0, since: now } };
        case 'stop':
            return clip.playing ? { ...clips, [id]: stop(clip, now) } : clips;
        case 'ended':
            // The next "play" begins from the start again.
            return clip.playing ? { ...clips, [id]: { playing: false, position: 0, since: now } } : clips;
    }
}
