import { useCallback, useState } from 'react';
import type { BattleEditor } from '@/application/editing/BattleEditor.ts';
import type { HostSession } from '@/application/hosting/HostSession.ts';
import type { PlayerSession } from '@/application/playing/PlayerSession.ts';
import { useServices } from '@/presentation/state/services.ts';
import { BrowserCheckPopup } from '@/presentation/views/BrowserCheckPopup.tsx';
import { ConnectPopup } from '@/presentation/views/ConnectPopup.tsx';
import { CreatePopup } from '@/presentation/views/CreatePopup.tsx';
import { Creator } from '@/presentation/views/creator/Creator.tsx';
import { HostPopup } from '@/presentation/views/HostPopup.tsx';
import { HostScreen } from '@/presentation/views/HostScreen.tsx';
import { InitialPopup } from '@/presentation/views/InitialPopup.tsx';
import { MainMenu } from '@/presentation/views/MainMenu.tsx';
import { PlayerScreen } from '@/presentation/views/PlayerScreen.tsx';
import styles from './App.module.css';

/**
 * The views of the state chart in SPEC.md. Everything between the lobby and the final results is one
 * screen, because there the host decides which view is shown.
 */
type Screen =
    | { name: 'mainMenu'; popup: 'initial' | 'create' | 'host' | 'connect' | 'check' | null }
    | { name: 'creator'; editor: BattleEditor }
    | { name: 'host'; session: HostSession }
    | { name: 'player'; session: PlayerSession };

export function App() {
    return (
        <div className={`${styles.app} bm-app`}>
            <div className={`${styles.background} bm-background`} />
            <CurrentScreen />
        </div>
    );
}

function CurrentScreen() {
    const { preferences } = useServices();
    const [username, setUsername] = useState(preferences.username);
    const [screen, setScreen] = useState<Screen>({
        name: 'mainMenu',
        popup: username === null ? 'initial' : null,
    });

    const toMenu = useCallback(() => setScreen({ name: 'mainMenu', popup: null }), []);
    const showPlayer = useCallback((session: PlayerSession) => setScreen({ name: 'player', session }), []);
    const openPopup = (popup: 'initial' | 'create' | 'host' | 'connect' | 'check') => () =>
        setScreen({ name: 'mainMenu', popup });

    switch (screen.name) {
        case 'creator':
            return <Creator editor={screen.editor} onLeave={toMenu} />;
        case 'host':
            return <HostScreen session={screen.session} onLeave={toMenu} />;
        case 'player':
            return <PlayerScreen session={screen.session} onLeave={toMenu} />;
        case 'mainMenu':
            return (
                <>
                    <MainMenu
                        username={username}
                        onChangeName={openPopup('initial')}
                        onCreate={openPopup('create')}
                        onHost={openPopup('host')}
                        onJoin={openPopup('connect')}
                        onCheckBrowser={openPopup('check')}
                    />
                    {(screen.popup === 'initial' || username === null) && (
                        <InitialPopup
                            current={username}
                            onConfirm={(name) => {
                                preferences.remember({ username: name });
                                setUsername(name);
                                toMenu();
                            }}
                            onCancel={username === null ? undefined : toMenu}
                        />
                    )}
                    {screen.popup === 'check' && <BrowserCheckPopup onClose={toMenu} />}
                    {screen.popup === 'create' && (
                        <CreatePopup
                            onOpen={(editor) => setScreen({ name: 'creator', editor })}
                            onCancel={toMenu}
                        />
                    )}
                    {screen.popup === 'host' && username !== null && (
                        <HostPopup
                            username={username}
                            onHost={(session) => setScreen({ name: 'host', session })}
                            onCancel={toMenu}
                        />
                    )}
                    {screen.popup === 'connect' && username !== null && (
                        <ConnectPopup username={username} onJoined={showPlayer} onCancel={toMenu} />
                    )}
                </>
            );
    }
}
