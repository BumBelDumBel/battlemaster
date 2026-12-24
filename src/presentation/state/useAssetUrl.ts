import { useEffect, useState } from 'react';
import type { AssetSource } from '../gameModules/gameUi.ts';

export type AssetUrl = { status: 'loading' } | { status: 'loaded'; url: string } | { status: 'failed' };

/** Makes a file of the battle available to the browser as long as the component is shown. */
export function useAssetUrl(assets: AssetSource, path: string | undefined): AssetUrl {
    const [result, setResult] = useState<{ path: string; asset: AssetUrl } | null>(null);

    useEffect(() => {
        if (path === undefined) return;
        let isObsolete = false;
        let url: string | null = null;
        assets.load(path).then(
            (blob) => {
                if (isObsolete) return;
                url = URL.createObjectURL(blob);
                setResult({ path, asset: { status: 'loaded', url } });
            },
            () => {
                if (!isObsolete) setResult({ path, asset: { status: 'failed' } });
            },
        );
        return () => {
            isObsolete = true;
            if (url) URL.revokeObjectURL(url);
        };
    }, [assets, path]);

    return result && result.path === path ? result.asset : { status: 'loading' };
}
