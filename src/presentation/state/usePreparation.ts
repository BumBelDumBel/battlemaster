import { useEffect, useState } from 'react';
import type { LoadedBattle } from '@/application/battle/loadBattle.ts';
import { useServices } from './services.ts';

export type Preparation = 'loading' | 'ready' | 'failed';

/** Loads everything that the games need in addition to the file, so that nothing is missing later on. */
export function usePreparation(battle: LoadedBattle | null): Preparation {
    const { games, logger } = useServices();
    const [finished, setFinished] = useState<{ battle: LoadedBattle; result: Preparation } | null>(null);
    useEffect(() => {
        if (!battle) return;
        let isCurrent = true;
        const finish = (result: Preparation) => {
            if (isCurrent) setFinished({ battle, result });
        };
        Promise.all(
            battle.games.map(async ({ logic, game }) => {
                const module = games.find((other) => other.logic.type === logic.type);
                await module?.ui.prepare?.(game);
            }),
        ).then(
            () => finish('ready'),
            (error: unknown) => {
                logger.warn('A game could not be prepared', error);
                finish('failed');
            },
        );
        return () => {
            isCurrent = false;
        };
    }, [battle, games, logger]);
    return finished?.battle === battle ? finished.result : 'loading';
}
