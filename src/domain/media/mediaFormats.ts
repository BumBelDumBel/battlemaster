export type MediaKind = 'image' | 'video' | 'audio';

const FORMATS: Record<MediaKind, Record<string, string>> = {
    image: {
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        webp: 'image/webp',
        gif: 'image/gif',
        svg: 'image/svg+xml',
    },
    video: { mp4: 'video/mp4', webm: 'video/webm' },
    audio: { mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav' },
};

const FONT_FORMATS: Record<string, string> = {
    woff2: 'font/woff2',
    woff: 'font/woff',
    ttf: 'font/ttf',
    otf: 'font/otf',
};

/** Files larger than this lead to a warning in the Creator. */
export const LARGE_FILE_BYTES = 200_000_000;

function extensionOf(path: string): string {
    return /\.([^./]+)$/.exec(path)?.[1]?.toLowerCase() ?? '';
}

export function extensionsOf(kind: MediaKind): string[] {
    return Object.keys(FORMATS[kind]);
}

export function isSupportedMedia(kind: MediaKind, path: string): boolean {
    return Object.hasOwn(FORMATS[kind], extensionOf(path));
}

export function mimeTypeOf(path: string): string {
    const extension = extensionOf(path);
    const all: Record<string, string> = {
        ...FORMATS.image,
        ...FORMATS.video,
        ...FORMATS.audio,
        ...FONT_FORMATS,
    };
    return all[extension] ?? 'application/octet-stream';
}
