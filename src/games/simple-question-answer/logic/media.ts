import { z } from 'zod';
import { effectsLength, effectsSchema, seedSchema, type Effect } from '@/domain/media/effects.ts';
import { seedOf } from '@/domain/random.ts';

/** How images, videos and audios behave in a round. Media files can inherit this from their game. */

const imagePlaybackSchema = z.object({
    /** Until the host shows it. */
    coverBefore: z.boolean(),
    /** Also until the host shows it again. */
    coverOnBuzz: z.boolean(),
});
/** Also for images with effects. */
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
/** An image with at least one effect behaves like a video. */
export interface PlaybackOf {
    image: ImagePlayback;
    animatedImage: VideoPlayback;
    video: VideoPlayback;
    audio: AudioPlayback;
}
export type MediaKind = keyof PlaybackOf;
export const MEDIA_KINDS = [
    'image',
    'animatedImage',
    'video',
    'audio',
] as const satisfies readonly MediaKind[];
export type AnyPlayback = PlaybackOf[keyof PlaybackOf];

/** `playback` is missing if it is inherited. */
export const playbackShapes = {
    image: {
        playback: imagePlaybackSchema.optional(),
        /** Used instead as long as there are effects. */
        animatedPlayback: videoPlaybackSchema.optional(),
        /** Missing if they are inherited. An empty list means none. */
        effects: effectsSchema.optional(),
        /** For everything random. Missing until it is rolled again. */
        seed: seedSchema.optional(),
    },
    video: {
        playback: videoPlaybackSchema.optional(),
        effects: effectsSchema.optional(),
        seed: seedSchema.optional(),
    },
    audio: { playback: audioPlaybackSchema.optional() },
};

/** What all media files of a game inherit. */
export const mediaSettingsSchema = z.object({
    /** For all images. */
    effects: effectsSchema.optional(),
    /** For all videos. What fits a picture rarely fits a video. */
    videoEffects: effectsSchema.optional(),
    image: imagePlaybackSchema.optional(),
    animatedImage: videoPlaybackSchema.optional(),
    video: videoPlaybackSchema.optional(),
    audio: audioPlaybackSchema.optional(),
});
export type MediaSettings = z.infer<typeof mediaSettingsSchema>;

export const STANDARD_PLAYBACK: PlaybackOf = {
    image: { coverBefore: false, coverOnBuzz: false },
    animatedImage: { autoStart: false, coverBefore: false, coverStopped: true },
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
    /** In seconds, if it ends by itself. */
    length?: number;
    autoStart: boolean;
    coverBefore: boolean;
    coverStopped: boolean;
    coverOnBuzz: boolean;
    stopOnBuzz: boolean;
}

interface Part {
    type: 'text' | 'image' | 'video' | 'audio';
    value: string;
    playback?: AnyPlayback | undefined;
    animatedPlayback?: VideoPlayback | undefined;
    effects?: readonly Effect[] | undefined;
    seed?: number | undefined;
}

const NO_EFFECTS: readonly Effect[] = [];

/** Its own ones, or those of the game. */
export function effectsOf({ media }: WithMedia, { type, effects }: Part): readonly Effect[] {
    switch (type) {
        case 'image':
            return effects ?? media?.effects ?? NO_EFFECTS;
        case 'video':
            return effects ?? media?.videoEffects ?? NO_EFFECTS;
        default:
            return NO_EFFECTS;
    }
}

/** Every file has its own random order, also if the effects are inherited. */
export function seedFor({ seed, value }: Part): number {
    return seed ?? seedOf(value);
}

export function mediaKindOf(
    game: WithMedia,
    part: Part & { type: Exclude<Part['type'], 'text'> },
): MediaKind {
    // A video behaves the same with and without effects.
    return part.type === 'image' && effectsOf(game, part).length > 0 ? 'animatedImage' : part.type;
}

export function ownPlayback(kind: MediaKind, part: Part): AnyPlayback | undefined {
    return kind === 'animatedImage' ? part.animatedPlayback : part.playback;
}

export function mediaRules(game: WithMedia, part: Part): MediaRules {
    const none = {
        isClip: false,
        autoStart: false,
        coverBefore: false,
        coverStopped: false,
        coverOnBuzz: false,
        stopOnBuzz: false,
    };
    const { type } = part;
    if (type === 'text') return none;
    const kind = mediaKindOf(game, { ...part, type });
    const isClip = kind !== 'image';
    return {
        ...none,
        isClip,
        stopOnBuzz: isClip,
        ...(ownPlayback(kind, part) ?? inheritedPlayback(game, kind)),
        ...(kind === 'animatedImage' && { length: effectsLength(effectsOf(game, part)) }),
    };
}

/** The media of the answer have ids of their own, as those of the question are only numbers. */
export const answerMediaId = (index: number) => `a${index}`;

/** Images are there anyway. */
export function startsWithSolution(part: { type: string; autoStart?: boolean | undefined }): boolean {
    return part.type !== 'image' && part.autoStart === true;
}
