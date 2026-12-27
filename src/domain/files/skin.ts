import { ASSETS_FOLDER, isSafeAssetPath } from './battleFile.ts';

const COMMENT = /\/\*[\s\S]*?(?:\*\/|$)/g;
const IMPORT = /@import\b[^;]*(?:;|$)/gi;
const URL_FUNCTION = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"']*))\s*\)/gi;

function assetPathOf(url: string): string | null {
    const path = url.trim().replace(/^\.\//, '');
    if (!path.startsWith(ASSETS_FOLDER)) return null;
    const withoutSuffix = path.slice(ASSETS_FOLDER.length).replace(/[?#].*$/, '');
    try {
        return decodeURIComponent(withoutSuffix);
    } catch {
        return withoutSuffix;
    }
}

/** All files of the root assets folder that are used by a skin. */
export function listSkinAssets(css: string): string[] {
    const paths = [...css.replace(COMMENT, '').matchAll(URL_FUNCTION)].map((match) =>
        assetPathOf(match[1] ?? match[2] ?? match[3] ?? ''),
    );
    return [...new Set(paths.filter((path) => path !== null))];
}

/** Those files of a skin that a file on the computer of the user is meant for, judging by its name. */
export function findSkinAssets(css: string, fileName: string): string[] {
    const normalize = (name: string) => name.normalize('NFC').toLowerCase();
    return listSkinAssets(css).filter(
        (path) => isSafeAssetPath(path) && normalize(path.split('/').at(-1) ?? '') === normalize(fileName),
    );
}

/**
 * Prepares a skin for being inserted into the page: assets are replaced by their real addresses, and
 * everything that would load something from outside is removed. This keeps the console clean, the
 * actual protection against external addresses is the Content Security Policy.
 */
export function resolveSkin(css: string, addressOf: (assetPath: string) => string | undefined): string {
    return css
        .replace(COMMENT, '')
        .replace(IMPORT, '')
        .replace(URL_FUNCTION, (match: string, double?: string, single?: string, bare?: string) => {
            const url = (double ?? single ?? bare ?? '').trim();
            if (url.startsWith('#') || /^data:/i.test(url)) return match;
            const path = assetPathOf(url);
            const address = path === null ? undefined : addressOf(path);
            return address === undefined ? 'url("data:,")' : `url("${address}")`;
        });
}
