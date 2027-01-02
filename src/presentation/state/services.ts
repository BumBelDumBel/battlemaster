import { createContext, use } from 'react';
import type { OpenedBattle } from '@/application/battle/openBattle.ts';
import type { LoadedBattle } from '@/application/battle/loadBattle.ts';
import type { BrowserFeatures } from '@/application/compatibility/browserFeatures.ts';
import type { BattleEditor } from '@/application/editing/BattleEditor.ts';
import type { HostOptions, HostSession } from '@/application/hosting/HostSession.ts';
import type { PlayerOptions, PlayerSession } from '@/application/playing/PlayerSession.ts';
import type { FileAccess, PickedFile } from '@/application/ports/files.ts';
import type { PlaceSearch } from '@/application/ports/places.ts';
import type { LastBattles, Preferences } from '@/application/ports/storage.ts';
import type { Logger } from '@/application/ports/system.ts';
import type { ConnectionReport } from '@/domain/compatibility/connectionReport.ts';
import type { Progress } from '@/domain/files/progressFile.ts';
import type { GameModule } from '../gameModules/gameUi.ts';

/** Everything the views can do. Put together in `src/app`, so that the views do not know how it works. */
export interface Services {
    appVersion: string;
    games: readonly GameModule[];
    files: FileAccess;
    /** Only for the Creator. */
    places: PlaceSearch;
    preferences: Preferences;
    lastBattles: LastBattles;
    logger: Logger;
    /** Both fail with a FileFormatError if the file cannot be used. */
    openForHosting(file: PickedFile): Promise<OpenedBattle>;
    readProgress(file: PickedFile, battle: LoadedBattle): Promise<Progress>;
    /** Whether this browser is able to connect to others at all. */
    canConnect(): Promise<boolean>;
    inspectBrowser(): Promise<BrowserFeatures>;
    /** Takes some seconds and uses the real servers. */
    testConnection(): Promise<ConnectionReport>;
    host(options: HostOptions): HostSession;
    join(options: PlayerOptions): PlayerSession;
    createBattle(name: string): BattleEditor;
    /** Fails with a FileFormatError if the file cannot be used, or a NotEditableError. */
    editBattle(file: PickedFile): Promise<BattleEditor>;
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
    const services = use(ServicesContext);
    if (!services) throw new Error('The services are missing');
    return services;
}

export function useGameModule(gameType: string | undefined): GameModule | undefined {
    return useServices().games.find(({ logic }) => logic.type === gameType);
}
