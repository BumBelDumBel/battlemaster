import type { BrowserFeatures } from '@/application/compatibility/browserFeatures.ts';
import { checkStorage } from '../storage/browserStores.ts';

/** With the codecs that are recommended in the Creator. Pictures are left out, as every browser shows them. */
const MEDIA_TYPES: Record<string, string> = {
    mp4: 'video/mp4; codecs="avc1.640028, mp4a.40.2"',
    webm: 'video/webm; codecs="vp9, opus"',
    mp3: 'audio/mpeg',
    ogg: 'audio/ogg; codecs="vorbis"',
    wav: 'audio/wav; codecs="1"',
};

/** The order matters, because most browsers also pretend to be Chrome or Safari. */
const BROWSERS: [name: string, pattern: RegExp][] = [
    ['Edge', /Edg\/(\d+)/],
    ['Opera', /OPR\/(\d+)/],
    ['Firefox', /Firefox\/(\d+)/],
    ['Chrome', /Chrome\/(\d+)/],
    ['Safari', /Version\/(\d+).*Safari/],
];

export function browserNameOf(userAgent: string): string {
    for (const [name, pattern] of BROWSERS) {
        const version = pattern.exec(userAgent)?.[1];
        if (version !== undefined) return `${name} ${version}`;
    }
    return 'unknown';
}

function isChromium(): boolean {
    const { userAgentData } = navigator as { userAgentData?: { brands: { brand: string }[] } };
    const brands = userAgentData?.brands.map(({ brand }) => brand) ?? [];
    // Everything based on Chromium names it, but the products themselves add their own name.
    return brands.includes('Chromium') && brands.every((brand) => brand === 'Chromium' || /not/i.test(brand));
}

/** Everything that can be found out immediately and without the internet. */
export async function inspectBrowser(
    network: { canConnect(): Promise<boolean> },
    files: { readonly canWrite: boolean },
): Promise<BrowserFeatures> {
    const [canConnect, canStore] = await Promise.all([network.canConnect(), checkStorage()]);
    const name = browserNameOf(navigator.userAgent);
    const player = document.createElement('video');
    return {
        browser: isChromium() ? name.replace('Chrome', 'Chromium') : name,
        isSecure: window.isSecureContext,
        canConnect,
        canWriteFiles: files.canWrite,
        canStore,
        canShowMaps: document.createElement('canvas').getContext('webgl2') !== null,
        unplayableFormats: Object.entries(MEDIA_TYPES)
            .filter(([, type]) => player.canPlayType(type) === '')
            .map(([extension]) => extension),
    };
}
