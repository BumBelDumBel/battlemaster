import type { AssetSource } from '../gameModules/gameUi.ts';

/** Width divided by height of a picture, or null if it cannot be shown or has no size. */
export async function pictureRatio(assets: AssetSource, path: string): Promise<number | null> {
    let url: string | null = null;
    try {
        url = URL.createObjectURL(await assets.load(path));
        const image = new Image();
        image.src = url;
        await image.decode();
        const { naturalWidth, naturalHeight } = image;
        // More digits would make no visible difference.
        return naturalWidth > 0 && naturalHeight > 0
            ? Math.round((naturalWidth / naturalHeight) * 1e5) / 1e5
            : null;
    } catch {
        return null;
    } finally {
        if (url !== null) URL.revokeObjectURL(url);
    }
}
