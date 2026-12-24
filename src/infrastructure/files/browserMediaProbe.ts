import type { MediaProbe } from '@/application/ports/files.ts';
import type { MediaKind } from '@/domain/media/mediaFormats.ts';

const TIMEOUT_MS = 10_000;

function loads(kind: MediaKind, url: string): Promise<boolean> {
    return new Promise((resolve) => {
        const element = kind === 'image' ? new Image() : document.createElement(kind);
        setTimeout(() => resolve(false), TIMEOUT_MS);
        element.addEventListener('error', () => resolve(false));
        element.addEventListener('load', () => resolve(true));
        element.addEventListener('loadeddata', () => {
            // A video whose picture cannot be decoded might still play its sound.
            resolve(!(element instanceof HTMLVideoElement) || element.videoWidth > 0);
        });
        if (element instanceof HTMLMediaElement) element.preload = 'auto';
        element.src = url;
    });
}

export const browserMediaProbe: MediaProbe = {
    async canPlay(kind, content) {
        const url = URL.createObjectURL(content);
        try {
            return await loads(kind, url);
        } finally {
            URL.revokeObjectURL(url);
        }
    },
};
