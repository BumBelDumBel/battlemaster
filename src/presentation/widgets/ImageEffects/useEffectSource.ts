import { useEffect, useState } from 'react';
import { forgetImage, MAX_IMAGE_SIZE } from './EffectRenderer.ts';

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

/** Null as long as it is loading. */
export function useEffectSource(url: string | undefined, path: string | undefined): HTMLCanvasElement | null {
    const [loaded, setLoaded] = useState<{ url: string; source: HTMLCanvasElement } | null>(null);
    useEffect(() => {
        if (url === undefined) return;
        let source: HTMLCanvasElement | null = null;
        const image = new Image();
        image.onload = () => {
            source = drawSource(image, /\.svg$/i.test(path ?? ''));
            setLoaded({ url, source });
        };
        image.src = url;
        return () => {
            image.onload = null;
            if (source) forgetImage(source);
        };
    }, [url, path]);
    return loaded && loaded.url === url ? loaded.source : null;
}
