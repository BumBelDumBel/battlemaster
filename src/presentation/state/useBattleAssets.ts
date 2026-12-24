import { useMemo } from 'react';
import type { AssetScope, LoadedBattle } from '@/application/battle/loadBattle.ts';
import type { AssetSource } from '../gameModules/gameUi.ts';

/** The files of the battle or of one of its games. */
export function useBattleAssets(battle: LoadedBattle, scope: AssetScope): AssetSource {
    return useMemo(() => ({ load: (path) => battle.loadAsset(scope, path) }), [battle, scope]);
}
