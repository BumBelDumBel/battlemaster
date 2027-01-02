import { useEffect, useState } from 'react';
import { forgetSource, MAX_IMAGE_SIZE, type EffectSource } from './EffectRenderer.ts';

/** Draws the image into a canvas once, not larger than necessary. */
function drawSource(image: HTMLImageElement, isVector: boolean): HTMLCanvasElement {
    // Some SVG files do not have a size of their own.
    const { naturalWidth: width, naturalHeight: height } = image;
    const [ownWidth, ownHeight] = width && height ? [width, height] : [300, 150];
    const largest = MAX_IMAGE_SIZE / Math.max(ownWidth, ownHeight);
    const scale = isVector ? largest : Math.min(1, largest);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(ownWidth * scale));
    canvas.height = Math.max(1, Math.round(ownHeight * scale));
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
}

/** Calls back with something that can be drawn, and returns a function that frees everything. */
function loadImage(url: string, path: string | undefined, onLoad: (source: EffectSource) => void) {
    let source: HTMLCanvasElement | null = null;
    const image = new Image();
    image.onload = () => {
        source = drawSource(image, /\.svg$/i.test(path ?? ''));
        onLoad(source);
    };
    image.src = url;
    return () => {
        image.onload = null;
        if (source) forgetSource(source);
    };
}

function loadVideo(url: string, onLoad: (source: EffectSource) => void) {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onloadeddata = () => onLoad(video);
    video.src = url;
    return () => {
        video.onloadeddata = null;
        video.pause();
        // Browsers keep the whole file otherwise.
        video.removeAttribute('src');
        video.load();
        forgetSource(video);
    };
}

/** Null as long as it is loading. A video is silent, and not part of the page. */
export function useEffectSource(
    url: string | undefined,
    path: string | undefined,
    kind: 'image' | 'video' = 'image',
): EffectSource | null {
    const [loaded, setLoaded] = useState<{ url: string; source: EffectSource } | null>(null);
    useEffect(() => {
        if (url === undefined) return;
        const onLoad = (source: EffectSource) => setLoaded({ url, source });
        return kind === 'video' ? loadVideo(url, onLoad) : loadImage(url, path, onLoad);
    }, [url, path, kind]);
    return loaded && loaded.url === url ? loaded.source : null;
}
