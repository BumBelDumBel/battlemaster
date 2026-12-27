import { useEffect, useState } from 'react';
import type { AssetScope, LoadedBattle } from '@/application/battle/loadBattle.ts';
import type { BattleView } from '@/application/protocol/battleView.ts';
import { listSkinAssets, resolveSkin } from '@/domain/files/skin.ts';

/** From weakest to strongest. The skin of a game is outside of all layers, so it always wins. */
const LAYERS = '@layer bm-app, bm-battle, bm-game;';

/** The default look of the background, see App.module.css. The skin of the battle might have replaced it. */
const BACKGROUND = `
    conic-gradient(from 155deg at 18% -12%,
        transparent 0deg, var(--bm-color-backdrop-light) 16deg, transparent 34deg),
    conic-gradient(from 172deg at 82% -12%,
        transparent 0deg, var(--bm-color-backdrop-light) 18deg, transparent 34deg),
    radial-gradient(ellipse 75% 55% at 50% 108%, var(--bm-color-backdrop-glow), transparent),
    linear-gradient(var(--bm-background-dim), var(--bm-background-dim)),
    var(--bm-battle-background) center / cover no-repeat,
    var(--bm-color-background)`;

interface BattleThemeProps {
    battle: LoadedBattle;
    view: BattleView;
}

/** Background images and skins of the battle and the current game. They disappear together with this component. */
export function BattleTheme({ battle, view: { phase, game } }: BattleThemeProps) {
    const activeGame = phase === 'lobby' || phase === 'battleResults' ? null : game?.index;
    return (
        <>
            <Theme battle={battle} scope="battle" isActive />
            {/* All of them are loaded in advance, so that the look does not change during an announcement. */}
            {battle.games.map((_, index) => (
                <Theme key={index} battle={battle} scope={index} isActive={index === activeGame} />
            ))}
        </>
    );
}

interface ThemeProps {
    battle: LoadedBattle;
    scope: AssetScope;
    isActive: boolean;
}

function Theme({ battle, scope, isActive }: ThemeProps) {
    const source = scope === 'battle' ? battle : battle.games[scope];
    const assets = scope === 'battle' ? battle.battle.assets : battle.games[scope]?.game.assets;
    const css = useThemeCss(battle, scope, source?.skinCss ?? null, assets?.background);
    if (!isActive || !css) return null;
    const { background, skin } = css;
    const isBattle = scope === 'battle';
    const variable = background && `:root { --bm-battle-background: url("${background}"); }`;
    return (
        <>
            {variable && (
                <style>
                    {isBattle
                        ? `${LAYERS} @layer bm-battle { ${variable} }`
                        : `${LAYERS} @layer bm-game { ${variable} .bm-background { background: ${BACKGROUND}; } }`}
                </style>
            )}
            {skin !== null && (
                <style data-testid={isBattle ? 'skin' : 'game-skin'}>
                    {isBattle ? `${LAYERS} @layer bm-battle { ${skin} }` : skin}
                </style>
            )}
        </>
    );
}

interface ThemeCss {
    /** The address of the image. */
    background: string | null;
    skin: string | null;
}

function useThemeCss(
    battle: LoadedBattle,
    scope: AssetScope,
    skinCss: string | null,
    background: string | undefined,
): ThemeCss | null {
    const [css, setCss] = useState<ThemeCss | null>(null);

    useEffect(() => {
        if (skinCss === null && background === undefined) return;
        let isObsolete = false;
        const urls = new Map<string, string>();

        const load = async (path: string) => {
            const blob = await battle.loadAsset(scope, path);
            if (!isObsolete) urls.set(path, URL.createObjectURL(blob));
        };
        const paths = [...listSkinAssets(skinCss ?? ''), background ?? []].flat();
        const existing = [...new Set(paths)].filter((path) => battle.hasAsset(scope, path));
        void Promise.allSettled(existing.map(load)).then(() => {
            if (isObsolete) return;
            const image = background === undefined ? undefined : urls.get(background);
            // The browser keeps the image, so that it is there as soon as it is needed.
            if (image !== undefined) new Image().src = image;
            setCss({
                background: image ?? null,
                skin: skinCss === null ? null : resolveSkin(skinCss, (path) => urls.get(path)),
            });
        });
        return () => {
            isObsolete = true;
            for (const url of urls.values()) URL.revokeObjectURL(url);
        };
    }, [battle, scope, skinCss, background]);

    return css;
}
