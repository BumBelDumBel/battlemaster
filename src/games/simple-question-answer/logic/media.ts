import { z } from 'zod';

/** How images, videos and audios behave in a round. Media files can inherit this from their game. */

const imagePlaybackSchema = z.object({
    /** Until the host shows it. */
    coverBefore: z.boolean(),
    /** Also until the host shows it again. */
    coverOnBuzz: z.boolean(),
});
const videoPlaybackSchema = z.object({
    autoStart: z.boolean(),
    /** Without any effect if it starts automatically. */
    coverBefore: z.boolean(),
    /** No matter why it has stopped, and also at its end. */
    coverStopped: z.boolean(),
});
const audioPlaybackSchema = z.object({
    autoStart: z.boolean(),
    stopOnBuzz: z.boolean(),
});

export type ImagePlayback = z.infer<typeof imagePlaybackSchema>;
export type VideoPlayback = z.infer<typeof videoPlaybackSchema>;
export type AudioPlayback = z.infer<typeof audioPlaybackSchema>;
export interface PlaybackOf {
    image: ImagePlayback;
    video: VideoPlayback;
    audio: AudioPlayback;
}
export type AnyPlayback = PlaybackOf[keyof PlaybackOf];

/** `playback` is missing if it is inherited. */
export const playbackShapes = {
    image: { playback: imagePlaybackSchema.optional() },
    video: { playback: videoPlaybackSchema.optional() },
    audio: { playback: audioPlaybackSchema.optional() },
};

/** What all media files of a game inherit. */
export const mediaSettingsSchema = z.object({
    image: imagePlaybackSchema.optional(),
    video: videoPlaybackSchema.optional(),
    audio: audioPlaybackSchema.optional(),
});
export type MediaSettings = z.infer<typeof mediaSettingsSchema>;

export const STANDARD_PLAYBACK: PlaybackOf = {
    image: { coverBefore: false, coverOnBuzz: false },
    video: { autoStart: false, coverBefore: true, coverStopped: true },
    audio: { autoStart: false, stopOnBuzz: true },
};

interface WithMedia {
    media?: MediaSettings | undefined;
}

export function inheritedPlayback<Kind extends keyof PlaybackOf>(
    { media }: WithMedia,
    kind: Kind,
): PlaybackOf[Kind] {
    return (media?.[kind] as PlaybackOf[Kind] | undefined) ?? STANDARD_PLAYBACK[kind];
}

/** All rules at once, so that nobody has to distinguish the kinds. */
export interface MediaRules {
    /** Whether it can be played at all. */
    isClip: boolean;
    autoStart: boolean;
    coverBefore: boolean;
    coverStopped: boolean;
    coverOnBuzz: boolean;
    stopOnBuzz: boolean;
}

interface Part {
    type: 'text' | keyof PlaybackOf;
    playback?: AnyPlayback | undefined;
}

export function mediaRules(game: WithMedia, { type, playback }: Part): MediaRules {
    const isClip = type === 'video' || type === 'audio';
    return {
        isClip,
        autoStart: false,
        coverBefore: false,
        coverStopped: false,
        coverOnBuzz: false,
        stopOnBuzz: isClip,
        ...(type !== 'text' && (playback ?? inheritedPlayback(game, type))),
    };
}
