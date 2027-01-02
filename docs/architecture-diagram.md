# Architecture at a glance

The rules behind these diagrams are in [spec/architecture.md](spec/architecture.md), and deviations from them in [decisions.md](decisions.md).

## Layers of the code

An arrow means "uses". Dependencies only point inwards, towards the domain, and the linter enforces this.

```mermaid
flowchart TB
    app["<b>app</b><br/>start, navigation, puts everything together"]
    games["<b>games</b><br/>registry and one folder per game:<br/>logic, interface, texts"]
    presentation["<b>presentation</b><br/>React views, common widgets,<br/>styles and skins, texts"]
    infrastructure["<b>infrastructure</b><br/>PeerJS, zip files, file dialogs,<br/>browser storage"]
    application["<b>application</b><br/>HostSession, PlayerSession, BattleEditor,<br/>protocol, ports, contract for games"]
    domain["<b>domain</b><br/>rules of a battle, file formats, numbers and units"]

    app --> games
    app --> infrastructure
    games --> presentation
    presentation --> application
    infrastructure -. implements the ports .-> application
    application --> domain
```

Arrows that skip a layer are left out: `app` also uses `presentation`, `games` also uses `application`, and all of them except `app` may use `domain` directly.

| To change...                             | Look at                                                                                  |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| when a game or battle is won             | `src/domain/battle`                                                                      |
| the format of `.battle` or `.bpg`        | `src/domain/files`                                                                       |
| what host and players tell each other    | `src/application/protocol`                                                               |
| what happens when someone disconnects    | `src/application/hosting`, `src/application/playing`                                     |
| the connection itself                    | `src/infrastructure/network`                                                             |
| a view of the state chart                | `src/presentation/views`                                                                 |
| the rules or views of the first game     | `src/games/simple-question-answer`                                                       |
| the rules or views of "Taking turns"     | `src/games/taking-turns`                                                                 |
| the rules or views of "Quick succession" | `src/games/quick-succession`                                                             |
| the contract that every game fulfills    | `GameLogic` in `src/application/gameModules`, `GameUi` in `src/presentation/gameModules` |

## A running battle

There is no backend. The browser of the host holds the only true state of a battle, and the players receive their own view of it.

```mermaid
flowchart LR
    subgraph host["Browser of the host"]
        direction TB
        hostViews["<b>Host views</b>"]
        hostSession["<b>HostSession</b><br/>the only true state"]
        rules["<b>Rules</b><br/>domain and GameLogic"]
        saved[("<b>Progress</b><br/>.bpg file and backup")]
        hostViews <--> hostSession
        hostSession <--> rules
        hostSession --> saved
    end

    subgraph player["Browser of each player"]
        direction TB
        playerViews["<b>Player views</b>"]
        playerSession["<b>PlayerSession</b><br/>own view of the state"]
        file[("<b>.battle file</b><br/>kept in the browser")]
        playerViews <--> playerSession
        playerSession <--> file
    end

    host <== "WebRTC: actions to the host, state to the players" ==> player
```

1. A player does something, e.g. buzzes. The `PlayerSession` sends the action to the host.
2. The `HostSession` checks the message and lets the rules calculate the new state.
3. Every player receives a new view of the state, without anything they may not see yet.
4. After each round, the progress is written to the `.bpg` file and to a backup in the browser.

The PeerJS server is only needed for finding each other. The `.battle` file is never sent by the app: everyone chooses it on their own, and only its fingerprint is compared.
