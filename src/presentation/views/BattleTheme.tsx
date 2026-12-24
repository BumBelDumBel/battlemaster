import { useEffect, useState } from 'react';
import type { LoadedBattle } from '@/application/battle/loadBattle.ts';
import { listSkinAssets, resolveSkin } from '@/domain/files/skin.ts';
import { useAssetUrl } from '../state/useAssetUrl.ts';
import { useBattleAssets } from '../state/useBattleAssets.ts';

/** Background image and skin of the battle. Both disappear together with this component. */
export function BattleTheme({ battle }: { battle: LoadedBattle }) {
    const assets = useBattleAssets(battle, 'battle');
    const background = useAssetUrl(assets, battle.battle.assets.background);
    const skin = useSkin(battle);
    return (
        <>
            {background.status === 'loaded' && (
                <style>{`:root { --bm-battle-background: url("${background.url}"); }`}</style>
            )}
            {skin && <style data-testid="skin">{skin}</style>}
        </>
    );
}

function useSkin(battle: LoadedBattle): string | null {
    const [skin, setSkin] = useState<string | null>(null);

    useEffect(() => {
        const css = battle.skinCss;
        if (css === null) return;
        let isObsolete = false;
        const urls = new Map<string, string>();

        const load = async (path: string) => {
            const blob = await battle.loadAsset('battle', path);
            if (!isObsolete) urls.set(path, URL.createObjectURL(blob));
        };
        const paths = listSkinAssets(css).filter((path) => battle.hasAsset('battle', path));
        void Promise.allSettled(paths.map(load)).then(() => {
            if (!isObsolete) setSkin(resolveSkin(css, (path) => urls.get(path)));
        });
        return () => {
            isObsolete = true;
            for (const url of urls.values()) URL.revokeObjectURL(url);
        };
    }, [battle]);

    return skin;
}
