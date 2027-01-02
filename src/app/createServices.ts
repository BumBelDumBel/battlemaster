import { loadBattle } from '@/application/battle/loadBattle.ts';
import { openForHosting, readFittingProgress } from '@/application/battle/openBattle.ts';
import { rememberBattle } from '@/application/battle/rememberBattle.ts';
import { BattleEditor, type EditorDependencies } from '@/application/editing/BattleEditor.ts';
import { checkEditable } from '@/application/editing/checkEditable.ts';
import { draftFrom, emptyDraft } from '@/application/editing/draft.ts';
import type { GameCatalog } from '@/application/gameModules/gameLogic.ts';
import { ANNOUNCEMENT_MS, HostSession } from '@/application/hosting/HostSession.ts';
import { JoinAttempts } from '@/application/playing/JoinAttempts.ts';
import { PlayerSession } from '@/application/playing/PlayerSession.ts';
import { gameModules } from '@/games/registry.ts';
import { inspectBrowser } from '@/infrastructure/compatibility/inspectBrowser.ts';
import { browserFileAccess } from '@/infrastructure/files/BrowserFileAccess.ts';
import { browserMediaProbe } from '@/infrastructure/files/browserMediaProbe.ts';
import { zipArchiveFormat } from '@/infrastructure/files/ZipArchiveFormat.ts';
import { PeerNetwork } from '@/infrastructure/network/PeerNetwork.ts';
import { readServerConfig } from '@/infrastructure/network/serverConfig.ts';
import { NominatimSearch } from '@/infrastructure/places/NominatimSearch.ts';
import { browserLastBattles } from '@/infrastructure/storage/browserLastBattles.ts';
import { browserBackupStore, browserBattleFileStore } from '@/infrastructure/storage/browserStores.ts';
import { LocalPreferences } from '@/infrastructure/storage/LocalPreferences.ts';
import { browserSystem } from '@/infrastructure/system/browserSystem.ts';
import { createConsoleLogger } from '@/infrastructure/system/consoleLogger.ts';
import type { Services } from '@/presentation/state/services.ts';

/** Wires the layers together. This is the only place that knows all of them. */
export function createServices(): Services {
    const system = browserSystem;
    const logger = createConsoleLogger(import.meta.env.PROD);
    const network = new PeerNetwork(readServerConfig(import.meta.env), logger);
    const archiveFormat = zipArchiveFormat;
    const files = browserFileAccess;
    const battleFiles = browserBattleFileStore;
    const backups = browserBackupStore;
    const lastBattles = browserLastBattles;
    const catalog: GameCatalog = {
        find: (type) => gameModules.find(({ logic }) => logic.type === type)?.logic,
    };
    const attempts = new JoinAttempts(system.uuid());
    const editing: EditorDependencies = {
        files,
        probe: browserMediaProbe,
        archiveFormat,
        system,
        lastBattles,
        logger,
        appVersion: __APP_VERSION__,
    };

    return {
        appVersion: __APP_VERSION__,
        games: gameModules,
        files,
        places: new NominatimSearch(),
        preferences: new LocalPreferences(),
        lastBattles,
        logger,
        async openForHosting({ content, name, writable }) {
            const dependencies = { archiveFormat, catalog, battleFiles, backups, logger };
            const opened = await openForHosting(content, name, dependencies);
            await rememberBattle(opened.battle.battle.name, writable, { lastBattles, logger });
            return opened;
        },
        readProgress: async ({ content, name }, battle) =>
            readFittingProgress(await content.text(), name, battle),
        canConnect: () => network.canConnect(),
        inspectBrowser: () => inspectBrowser(network, files),
        testConnection: () => network.testConnection(),
        host(options) {
            const session = new HostSession(options, {
                network,
                backups,
                system,
                logger,
                announcementMs: Number(import.meta.env.VITE_ANNOUNCEMENT_MS ?? ANNOUNCEMENT_MS),
            });
            session.open();
            return session;
        },
        join(options) {
            const dependencies = { network, battleFiles, archiveFormat, catalog, system, logger, attempts };
            const session = new PlayerSession(options, dependencies);
            session.connect();
            return session;
        },
        createBattle: (name) => new BattleEditor(emptyDraft(system.uuid(), name), null, true, editing),
        async editBattle({ content, name, writable }) {
            const loaded = await loadBattle(content, name, archiveFormat, catalog);
            checkEditable(loaded);
            await rememberBattle(loaded.battle.name, writable, { lastBattles, logger });
            const draft = await draftFrom(loaded, () => system.uuid());
            return new BattleEditor(draft, writable, false, editing);
        },
    };
}
