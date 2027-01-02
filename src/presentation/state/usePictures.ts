import { useEffect, useState } from 'react';
import type { AssetSource } from '../gameModules/gameUi.ts';

export type Picture = { status: 'loaded'; url: string; ratio: number | null } | { status: 'failed' };
/** By path. Whatever is missing is still loading. */
export type Pictures = Readonly<Record<string, Picture>>;

async function readPicture(assets: AssetSource, path: string): Promise<Picture> {
    try {
        const url = URL.createObjectURL(await assets.load(path));
        const image = new Image();
        image.src = url;
        // Without it, the browser would only start with that as soon as the picture is shown.
        await image.decode().catch(() => undefined);
        const { naturalWidth, naturalHeight } = image;
        const ratio = naturalWidth && naturalHeight ? naturalWidth / naturalHeight : null;
        return { status: 'loaded', url, ratio };
    } catch {
        return { status: 'failed' };
    }
}

/**
 * Loads pictures before they are shown, as slower computers would have less time for an answer otherwise. They stay
 * available as long as the component is shown.
 */
export function usePictures(assets: AssetSource, paths: readonly (string | undefined)[]): Pictures {
    const [pictures, setPictures] = useState<Pictures>({});
    const [cache] = useState(() => new Map<string, Promise<Picture>>());
    const wanted = JSON.stringify(paths.filter((path) => path !== undefined));

    useEffect(() => {
        for (const path of JSON.parse(wanted) as string[]) {
            if (cache.has(path)) continue;
            const reading = readPicture(assets, path);
            cache.set(path, reading);
            void reading.then((picture) => setPictures((others) => ({ ...others, [path]: picture })));
        }
    }, [assets, cache, wanted]);

    useEffect(
        () => () => {
            for (const reading of cache.values()) {
                void reading.then((picture) => {
                    if (picture.status === 'loaded') URL.revokeObjectURL(picture.url);
                });
            }
            cache.clear();
        },
        [cache],
    );
    return pictures;
}
