# Architecture

Part of the [Battlemaster spec](../../SPEC.md).

## Technology stack
Battlemaster is a React app written in TypeScript for type safety. It is a static website without an own backend.

| Purpose | Choice |
| --- | --- |
| Build | Vite, npm |
| Language | TypeScript in strict mode |
| Interface | React, CSS Modules plus CSS variables and stable class names for skins |
| State | Zustand |
| WebRTC | PeerJS |
| Validation of files and messages | Zod. Types are derived from the schemas. |
| Zip | zip.js, as it can read single files from a large zip without loading everything |
| Maps | MapLibre GL JS with data of Natural Earth. Only loaded if a battle has a map. |
| Texts | i18next with react-i18next |
| Browser storage | IndexedDB for files, backups and the last battles, localStorage for username, player id and volume |
| Tests | Vitest, Testing Library, Playwright |
| Code quality | ESLint, Prettier |

## Principles
- Clean Architecture. Prefer reusable, clean solutions instead of ad-hoc workarounds.
- Rules of battles and games are plain TypeScript without React, PeerJS or browser APIs, so that they can be tested on their own.
- Browser features (file access, storage, network, time, randomness) are used through interfaces.
- Dependencies only point inwards. This is enforced by a lint rule:

| Layer | Contains | May use |
| --- | --- | --- |
| Domain | Battle, players, win conditions, points, unit conversion, file schemas | nothing else |
| Application | Hosting, joining, saving and editing a battle, interfaces for the outside world | Domain |
| Infrastructure | PeerJS, file access, IndexedDB, zip | Application, Domain |
| Presentation | React views, widgets | Application, Domain |

## Structure
```text
src/
    app/              start of the app, views and navigation, wiring of the layers
    domain/
    application/
    infrastructure/
        network/      the one communication module
        files/
        storage/
        places/       search in OpenStreetMap for the Creator
    presentation/
        views/        MainMenu, Creator, Lobby, GameResults, ...
        widgets/      common widgets library
        styles/       CSS variables, default look
        i18n/
    games/
        registry.ts   list of all game modules
        simple-question-answer/
        taking-turns/
        quick-succession/
```

- Navigation follows the state chart in [SPEC.md](../../SPEC.md#program-state-chart). There are no separate addresses (URLs) for the views, because most of them make no sense without a running battle.
- Views never access the network or files directly.

## Game modules
Game types are separated in code and files from one another, as they will grow to double digits. Each game is a folder in `games/` with one entry point that is added to the registry. Adding a game must not require changes anywhere else. A game must not use code from another game.

A game module provides:

| Part | Purpose |
| --- | --- |
| Game type and display name | For *battle.json* and the selection in the Creator |
| Minimum and maximum number of players | Optional, if a game is limited by player count |
| Schema of its *game.json* | Structure, plus the check whether the game is playable |
| Creation of a new game and a new round | For the Creator, taking the defaults into account |
| List of used assets | So that the Creator can clean up and check files |
| Host logic | Takes the current state and an action (from a player or the host) and returns the new state. Without side effects. |
| Player view of the state | Removes everything a player is not supposed to see yet |
| Result of a round | Which players get how many round points, and how many a player can get at most per round (needed for `bestOf`) |
| Log | Optional, describes what has changed in a round for the log of the host |
| Module state | Optional, what has to be saved between rounds in the .bpg file |
| Preparation | Optional, loads what is needed in addition to the file before a player can get ready, e.g. maps |
| Rules | Short texts that explain the game in the GameIntro |
| React components | Player view, host view, optionally what is shown above each avatar, and editors for settings, defaults and rounds |

The battle itself takes care of everything that is the same for all games: announcement, intro, player list, points, corrections, win conditions, ties, saving, connection and reconnecting.

## Common widgets
Games should rely on a common widgets library, which also helps with full skinning support. At least:
- player tile (avatar or later webcam, name, points, state)
- row of player tiles
- top bar
- buttons, popups, confirmation dialog, input fields, dropdown
- choices: segments, chips and tiles for one of several options, switches and toggle chips for on and off
- cards that group the fields of an editor
- number field with automatic grouping
- question text, image, video and audio controlled by the host
- buzzer, timer, answer above an avatar, glow for whoever has to act
- edit menu of the host
- standings
- map with pins, areas and lines, the only code that uses the map library

What several games need is not part of any of them. Besides the widgets above, these are:

| Part | Where |
| --- | --- |
| Timer: state, lengths, buttons for the host | `domain/timer.ts`, `widgets/TimerControls.tsx` |
| Strikes: who is out, the last one standing, who wins if nothing is left | `domain/strikes.ts`, `widgets/StrikeFields.tsx` |
| A short time as a bar, and what happens exactly when it ends for players | `widgets/TimeBar.tsx`, `state/useIsOver.ts` |
| Keys for playing, which work no matter what is focused | `state/useRoundKeys.ts` |
| Pictures that are ready before they are shown | `state/usePictures.ts` |
| Mixing a list once in the Creator | `domain/shuffle.ts`, `widgets/ShuffleButton.tsx` |
| Ending a round before its time | `widgets/EndRoundButton.tsx` |
| Values that are inherited from the game, and editing several rounds at once | `widgets/InheritableGroup.tsx`, `widgets/commonValue.ts` |
| Points of a buzzer: correct answer, effect of a wrong one | `domain/battle/buzzerPoints.ts`, `widgets/PointsFields.tsx` |
| Items with a value in the same unit | `domain/numbers/valueItems.ts` |
| Numbers with a unit, years and dates | `domain/numbers/`, `widgets/UnitFields.tsx`, `widgets/UnitValueField.tsx` |
| Drafts of answers, and logging them in | `domain/answers.ts`, `state/useDraft.ts` |
| Items with a text or a picture: comparing, showing, editing, pasting | `domain/items.ts`, `widgets/ItemCard.tsx`, `widgets/ItemsEditor.tsx`, `widgets/AddItems.tsx` |
| Comparing and searching texts | `domain/texts/` |
| The short name of a round in the Creator | `widgets/RoundNameEditor.tsx` |
| One round for each of several files | `widgets/RoundsFromFiles.tsx` |
| Who gets how many points, and dots for the points | `widgets/PointWinners.tsx`, `widgets/pointDots.ts` |

All widgets only use CSS variables for their look, and have the stable class names described in [Skins](file-formats.md#skins).

## Errors and logging
- Errors that concern the user are shown in understandable language, together with what they can do.
- There is a small logger with levels (trace, info, warn, error). In the production version, only warn and error are printed to the console. Nothing is sent anywhere.
- A Content Security Policy only allows files of the app itself and connections to the configured servers and to the place search of OpenStreetMap.

## Tests
- **Unit tests** for the domain and the host logic of each game: win conditions including ties and early end of `bestOf`, both point allocations, all buzzer options, closest estimation, unit conversion, number field, reading of old and broken files.
- **Component tests** for widgets with logic, e.g. the number field.
- **End-to-end tests** with one host and at least two players in separate browser contexts, using a local PeerServer:
  1. Create a battle in the Creator, save it and open it again.
  2. Play a full battle with all three answer types, up to the BattleResults.
  3. A player reloads the page during a round and is back with the correct state.
  4. The host reloads the page and resumes from the progress file.
  5. A player with a different .battle file cannot get ready.

## The first version is done when
- all views of the state chart work as described,
- a battle with 8 players can be played from the Lobby to the BattleResults without errors,
- all tests listed above pass,
- an example battle with all answer types and media types, and an example skin are part of the repository.
