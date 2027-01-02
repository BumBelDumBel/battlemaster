# Battlemaster
Battlemaster is a quiz app. A host creates a battle that consists of multiple games and invites players to join, who then play against each other in these games. The host runs the battle as quizmaster and does not play.

Everyone is expected to be in an external voice chat (e.g. Discord) or in the same room. Battlemaster itself has no voice chat.

## Spec files

| File | Content |
| --- | --- |
| SPEC.md (this file) | Overview, nomenclature, rules of a battle, views, requirements, scope |
| [docs/spec/simple-question-answer.md](docs/spec/simple-question-answer.md) | The first game: round flow, answer types, units, host and player views, editor |
| [docs/spec/taking-turns.md](docs/spec/taking-turns.md) | The second game: turns, strikes, kinds of rounds, host and player views, editor |
| [docs/spec/quick-succession.md](docs/spec/quick-succession.md) | The third game: many small questions or items after each other, pauses, kinds of rounds, host and player views, editor |
| [docs/spec/file-formats.md](docs/spec/file-formats.md) | `.battle` file, `battle.json`, `game.json`, skins, `.bpg` progress file |
| [docs/spec/networking.md](docs/spec/networking.md) | Connection, join codes, reconnecting, messages, buzzer, media sync |
| [docs/spec/architecture.md](docs/spec/architecture.md) | Technology stack, code structure, game modules, testing |

## Nomenclature

- A **battle** consists of at least one game, and is the thing that players play. Winning games gives battle points, and whoever has the most battle points in the end wins the battle.
- A **game** is a singular "discipline" players compete in when playing a battle. E.g. "Memory", "Guess the character" or "Simon says".
- A game can consist of multiple **rounds**. Rounds are repeated plays of the same game and give round points towards it.
- A **tiebreaker round** is an additional round that is only played if there is a tie for first place at the end of a game.
- A **turn** is the turn of a player, internally within the round of a game. A game may have turns, but does not require them (e.g. in cases where players play at the same time).
- **Round points** are the points within a game. They decide who wins the game and are gone afterwards.
- **Battle points** are the points for won games. They decide who wins the battle.

## Rules of a battle

### Win conditions
Games and battles use the same three win conditions. For a game, X counts round points or rounds. For a battle, X counts battle points or games.

| Type | Ends when |
| --- | --- |
| `firstToReach` X | someone has at least X points, or there is nothing left to play |
| `bestOf` X | X rounds/games have been played, or earlier once nobody can catch up with or tie the leader, or there is nothing left to play |
| `playAll` | all rounds/games have been played, even if the winner is already certain |

- In every case, whoever has the most points at that moment wins.
- The win condition is only checked when the host moves on from a finished round or game, so score corrections made before that still count.
- "Nobody can catch up" for `bestOf` means that the leader's lead is bigger than the number of points that are still available to a single player, plus those the leader could still lose. If a remaining round has no limit (e.g. a multibuzzer), it does not end early. In a battle with linear point allocation, later games count with their higher value.

### Match point
A player has match point if they would win by getting the most points for a right answer in the current round, or by winning the game that is about to start, while everyone else gets nothing. Winning means that the game or battle is over, and that the player is alone in first place.
- It exists for all win conditions, and several players can have it at once. For a round without a limit, a single right answer counts. Points for wrong answers of others do not count.
- With a single player, it only exists for `firstToReach`.
- **Game**: a glow behind the player rises from the bottom of the screen and pulsates, from the start of the round until it is finished.
- **Battle**: the announcement of the game names the players, and the same glow is behind them until the first round starts.

### Ties
A game of any type can have tiebreaker rounds. They do not count as rounds for the win condition. If several players are tied for first place when the game ends, they are played in their fixed order:
- All players take part, not only the tied ones, and points count as usual. So someone else can also catch up and win.
- As soon as one player is alone in first place, the game is over and the remaining tiebreaker rounds are skipped.
- Before each of them, the host can also decide directly instead.

A battle can also have one **tiebreaker game**. It follows the same rules: if several players are tied for first place when the battle ends, it is played by everyone and gives battle points as usual, like the next game after those that have been played. It does not count as a game for the win condition, and the host can decide directly instead. It is a normal game, so it can have tiebreaker rounds of its own.

If several players are still tied for first place when a game or the battle ends, the host is asked to decide:
- pick one of the tied players as winner (e.g. after a spoken tie-break question), or
- let all tied players win. For a game, each of them gets the full battle points. For the battle, they are all shown as winners.

If the battle ends with a tie, the GameResults of the last game are shown first. The host is only asked after clicking on "Finish battle", or can start the tiebreaker game from there.

### Battle points
- `constant`: every game gives 1 battle point.
- `linear`: the first game gives 1 battle point, the second 2, the third 3, and so on.

### Score corrections
The host can raise or lower the round points of any player at any time during a round, also after the solution was revealed. Battle points can be corrected on the GameResults screen. Battle points cannot go below 0. Round points can only do so if the setting "Points can be negative" of the game is on, otherwise every single deduction stops at 0. There is no undo function.

## Program state chart

The following state chart shows the views of the program and how they are connected.

```mermaid
---
title: Program Views State Chart
---
stateDiagram
    state has_name <<choice>>
    [*] --> has_name
    has_name --> InitialPopup: no username saved
    has_name --> MainMenu: username known

    InitialPopup --> MainMenu
    MainMenu --> InitialPopup: change username
    MainMenu --> CreatePopup
    MainMenu --> HostPopup
    MainMenu --> ConnectPopup

    CreatePopup --> MainMenu: cancel
    CreatePopup --> Creator
    Creator --> MainMenu: save or discard work, return

    HostPopup --> Lobby
    ConnectPopup --> Lobby
    ConnectPopup --> BattleLoop: reconnect to running battle
    HostPopup --> MainMenu: cancel
    ConnectPopup --> MainMenu: cancel
    Lobby --> MainMenu: back
    Lobby --> BattleLoop: start or resume battle

    state BattleLoop {
        [*] --> GameAnnouncement
        GameAnnouncement --> GameIntro
        GameIntro --> GameInternalLogic: host starts the round
        state GameInternalLogic {
            [*] --> [*]
        }
        state post_game <<choice>>
        GameInternalLogic --> post_game: Game finished, winner declared
        post_game --> GameResults: There will be a next game, or the battle is tied
        GameResults --> GameAnnouncement: host starts next game
        post_game --> [*]: Battle ending condition met, clear winner
        GameResults --> GameAnnouncement: host starts the tiebreaker game
        GameResults --> [*]: host finishes a tied battle
    }

    BattleLoop --> MainMenu: leave battle
    BattleLoop --> BattleResults: battle done
    BattleResults --> MainMenu
```

Here is a brief overview of what all states do:
- **InitialPopup** makes people choose a username. The name is remembered in the browser, so the popup only appears on first use or when the user changes the name from the main menu.
- **MainMenu** consists of three stylized buttons (Create, Host, Join) to move on to the proper menus. The version of the app is shown faintly at the bottom right.
- **CreatePopup** asks for a battle file to edit, or creates a new battle file.
- **Creator** is a view to create a battle by defining games and their rounds to be played.
- **HostPopup** asks for the .battle file to be played, and optionally a .bpg file to resume a battle. Then starts the hosting of the battle and moves the host into the lobby.
- **ConnectPopup** asks the player to enter a code to join a battle. Then joins said battle and moves the player into the lobby, or straight back into the battle if it is already running.
- **Lobby** is where players assemble until the host starts the battle. Players load the .battle file locally themselves.
- **BattleLoop** is the battle continually moving through the games that are to be played.
- **GameAnnouncement** is a transitional state, in which an animation is played showing the number and name of the game. It covers the whole screen, but host and players can still be seen behind it. It then automatically moves on to the intro of the game.
- **GameIntro** gives the host time to explain the rules before anyone sees the first question. It shows the rules of the game, how it is won, and the battle points it gives. The rules depend on the game type, unless the game has its own. They have to be switched on for a game, otherwise only its name is shown. It is the same for all games, and only moves on when the host starts the round.
- **GameInternalLogic** is the logic and the related views of the game itself. As these are different depending on the game being played, this is just a placeholder.
- **GameResults** is a results screen being shown in between games. It shows current standings, and the amount of games left to play. It is also used as a break when players request it, because it only moves on once the host decides to go to the next game.
- **BattleResults** shows a summary of all games played, and the final winner of the battle.

## Views
This chapter contains general layout ideas. Do not copy the sketches one-to-one, but take them as inspiration of how things should generally look.

The default look (without a skin) is a new, dark, game-show-like design. It does not follow the old Flutter app.

### Top bar
In a lot of views, you will see a top bar. This bar contains from left to right: a back button (if applicable), the name of the current view, and a settings button.

- The settings button opens a small popup with volume sliders for sound effects, typing sounds, and the sounds of questions. They only apply to the local user and are remembered in the browser. The last one controls video and audio in questions, and is also part of every video and audio. The other two have no function yet.
- After the lobby, the bar is hidden for host and players. It appears when the mouse is moved to the upper edge of the screen, like a hidden taskbar, and stays as long as the settings are open.
- From the lobby on, the ping the player has to the host is shown in the upper right corner of the screen, small and independent of the bar (for the host, the [question timer](#in-game) is there instead).

### Popups
- **InitialPopup**: a username has 1 to 20 characters, surrounding spaces are removed.
- **CreatePopup**: either enter a name for a new battle, open an existing .battle file, or one of the last battles.
- **Last battles**: the CreatePopup and the HostPopup list up to 8 battles that were opened, saved or hosted, the latest first, with the name of the battle, the file, and when it was last used.
  - A click opens the battle. The browser may ask for permission again. If the file was moved or deleted, a message offers to remove the entry.
  - Removing an entry never deletes the file.
  - Only in Chrome and Edge, as other browsers cannot remember files.
- **HostPopup**
  - Choose the .battle file. If it is not playable, the popup lists the problems and hosting is not possible.
  - Optionally choose a .bpg file. It must belong to the chosen .battle file, otherwise an error is shown.
  - Choose where the progress is saved (see [Saving](#saving)).
  - If the browser still holds a backup of an unfinished battle that fits the chosen file, the popup offers to continue from it.
- **ConnectPopup**: enter the join code. Errors are shown in the popup: battle not found, battle full, battle already running (and the player was not part of it), username already taken, different app version.

### Right click
During a battle, only the host has these menus. They are shortcuts: except for hiding media, everything in them can also be done in another way.

| Where | Entries |
| --- | --- |
| Player in the lobby | Remove, but not in a resumed battle |
| Player during a round (tile or answer) | Raise or lower the round points, and whatever the game allows |
| Player in the GameResults | Raise or lower the battle points |
| Media of a question | Play or stop, restart, finish effects, hide from players or show |
| Games and rounds in the Creator | Duplicate, delete, move to or from the tiebreakers |
| Media files in the Creator | Replace, move, remove |

- Entries that are not possible right now are grayed out. After changing points, the menu stays open.
- In the Creator, the menu applies to all selected rounds. A round that is not selected gets selected first.
- The menu can also be opened with the menu key or Shift+F10, and used with the arrow keys.
- From the lobby to the BattleResults, the menu of the browser is blocked for everyone, except in text fields.

### Creator
![](docs/creator.png)

The creator view is quite simple: on the left is a column containing general settings, all games, and a button to add another game, and to the right of that is a column containing all settings and rounds for the current game. The rest of the screen is used for the specific settings available for the selected round / defaults / general settings for the game.

- **General settings** (gear at the top left) consist of three pages:
  - **General**: name, description, minimum and maximum number of players, win condition, point allocation, logo, background image, and skin (import of a `skin.css` file).
  - **Overview**: all games with title, type and number of rounds and tiebreaker rounds, and a button to open each of them.
  - **Errors**: all errors and warnings of the battle, each with a button that leads to the affected field.
- **Add game**: asks for the type of the game. There are three types: [Simple question-answer](docs/spec/simple-question-answer.md), [Taking turns](docs/spec/taking-turns.md) and [Quick succession](docs/spec/quick-succession.md).
- **Settings** of a game: name, win condition, whether points can be negative, whether the rules are shown before the game (off by default), rules (optional, one per line, replacing the automatic ones of the game type), background image, and skin. The last two are only used while the game is played. The tab is marked if something on this page is wrong.
- **Files of a skin**, e.g. fonts and pictures, can be added below an imported skin, both for the battle and for games. The Creator lists which files the skin uses, and which of them are missing. Files are assigned by their name, and those that the skin does not use are not added.
- **Shared list** of a game: content that several rounds use one after another. Only for games that have something like this.
- **Defaults** of a game: values that are copied into every newly added round, e.g. the question and the answer type. Changing the defaults later does not change existing rounds. Several rounds can also be created at once from media files here.
- **Inheritance** of a game, if its type supports it: values for all rounds that do not have their own. They are looked up and not copied, so changing them also affects existing rounds.
- **Rounds** are listed with their number, an icon for their kind (e.g. the answer type), and short name. If there is no short name, the start of the question text is shown.
- Games and rounds can be reordered by dragging, duplicated and deleted. Deleting asks for confirmation, which can be switched off separately for games and rounds until the Creator is left.
- **Several rounds** of a game can be selected like files, with Ctrl and Shift. Outside of text fields, Ctrl+A selects all regular rounds, and pressing it again also the tiebreaker rounds. They are then edited as one: fields with different values show "multiple", and whatever is entered applies to all selected rounds. New media files are added to each of them. Dragging, duplicating and deleting also apply to the whole selection.
- Every change can be **undone and redone** (Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z, and buttons in the top bar). Continuous typing in a field is one step.
- **Tiebreaker rounds** are listed in a section of their own below the other rounds. Rounds get there by dragging, or with a switch at the bottom of the round.
- The **tiebreaker game** is listed below the other games. A game gets there by dragging, or with a switch at the bottom of its settings. As there can only be one, the previous one becomes a regular game again.
- The games are shown as numbers. While the mouse is over them, their names are shown as well, and the rounds are reduced to their numbers. This ends when the mouse leaves the games, or after clicking on one.
- A **randomize order** button shuffles all rounds of the current game once, except for the tiebreaker rounds. The new order is visible right away and is saved like any other change.
- There is a **save** button (also Ctrl+S) and an indicator for unsaved changes. Leaving with unsaved changes asks: save, discard or cancel. Closing the browser tab with unsaved changes triggers the browser's warning.
- Media files can be dropped wherever they can be chosen. Dropping them anywhere else has no effect.
- Unfinished battles can be saved. Problems that prevent hosting (e.g. a round without an answer) are marked at the affected game and round, and shown directly at the affected field. In something new, an empty field is only marked after leaving it or coming back to the page. A `firstToReach` value that cannot be reached with the existing rounds or games, or a `bestOf` value higher than their number, only gives a warning.

### Lobby
![](docs/lobby.png)

"Game logo" and "game description" in the sketch are the logo and description of the battle. If there is no logo, the name of the battle is shown instead.

- The join code is clearly visible for the host, with a button to copy it.
- After joining, a player is asked to choose the .battle file. The app checks that it is the same file the host uses. The file is kept in the browser, so it does not have to be chosen again after a reload.
- A player can only click ready after the correct file has been loaded. Ready can be taken back.
- The avatar of each player shows the state: file missing, not ready, ready.
- The host can start the battle if all players have readied themselves and the number of players is within the limits of the battle.
- The host sees how many players are there and how many are possible, highlighted if there are too few or if the battle is full. A resumed battle does not show this, as nobody new can join.
- The host can remove a player from the lobby. A removed player gets a message and returns to the main menu.
- A player who disconnects in the lobby is removed from the list and can simply join again.
- If the host leaves, the lobby is closed for everyone.
- **Resumed battle**: all players from the progress file are listed, with those missing marked as not connected. No new players can join. The host can start as soon as at least one player is connected and all connected players are ready. The others can reconnect later.

### In game
![](docs/ingame.png)

Host and players are visible for everyone in all views from the lobby up to the BattleResults, always in the same place: the host on the right, the players at the bottom. The host also sees their own tile. This is where the webcams will be later on.

There is a lot missing in this image. Everything specific to a game is described in its own file: [Simple question-answer](docs/spec/simple-question-answer.md), [Taking turns](docs/spec/taking-turns.md) and [Quick succession](docs/spec/quick-succession.md). For all games:

- Every player has a tile with avatar, name and round points. The points are a number, or dots in games that are won with a small, fixed number of points, unless points can be negative or someone has more points than dots. Battle points are only shown on the results screens. The own tile is recognizable.
- During a round, whatever a player has to do (e.g. the buzzer) is in the middle of the screen between the players. With an odd number of players, the additional one is on the left. The host has everything on the right side instead.
- Most battles have 2 to 4 players, and the layout is made for them. The tiles of up to 8 players still fit into one row on a 16:9 screen. With more players, they shrink and wrap.
- The number of the current round is shown, and the total number of rounds. Tiebreaker rounds have their own numbers, and show the points as numbers instead of dots.
- Disconnected players are marked as such for everyone.
- Only the host sees a small **question timer** in the upper right corner, with the time since the round has started. It stops when the round is finished, and stays visible until the host moves on.
- The host also sees the ping of each player connected to them, and has a menu for editing points and whatever else the game allows to correct.
- **Back** asks for confirmation.
  - For a player, it counts as a disconnect: they can come back with the same code.
  - For the host, it ends the session for everyone. The progress is saved and the battle can be resumed later.

### GameResults
- Is not shown after the last game, unless the battle is tied.
- Shows who won the last game, the battle points of all players, and the number of games left to play. With `firstToReach` or `bestOf`, this is the maximum number of games left.
- Only the host can move on to the next game.

### BattleResults
- Shows the winner(s), the final battle points, and for each played game its name, its winner(s) and the points it gave.
- Everyone returns to the main menu on their own. If the host leaves, the others keep seeing the results.

## Requirements
- A battle consists of one host and an arbitrary number of players (games might be limited by player count). There is no fixed upper limit in the app, but it is designed and tested for up to 8 players.
- A battle saves its progress regularly into a .bpg (battle progress) file on the host's computer. The battle can be restored from said file in the HostPopup.
- Users can reconnect to a running battle, using the same code they used to connect initially. The code is remembered in the browser of the player until the battle is over.
- Only players who were part of the battle when it started can reconnect. Nobody can join later.
- If a player disconnects, the battle continues. The player keeps their points, and the host can wait for them before moving on.
- Usernames are unique within a battle (ignoring upper and lower case).
- Players and host have a non-selectable generic avatar for now.
- The game should be made for 16:9 monitors, but resize properly when loaded at different resolutions or aspect ratios.
- The app is dark mode only.
- The interface is in English. All texts are kept in one place, so that other languages can be added later.
- The app is a static website, served over HTTPS (or localhost during development). Browser features for file access and hashing require this.
- Players can use current desktop versions of Chrome, Edge, Firefox and Safari. For host and creator, Chrome or Edge is recommended because of file saving.

### Log
The host can open a log of everything important with a button in the upper right corner, from the Lobby to the BattleResults. Players never see or receive it.
- It opens at the side and stays open while the host continues. Everything else gets less space, but nothing is covered or blocked.
- **Battle**: started, resumed, tie decided, finished with its winners
- **Games**: started, finished with winners and battle points
- **Rounds**: started, answering closed by the host or the timer, reopened, solution revealed, ended early, finished, started again after an interruption
- **Points**: gained or lost with the reason and the new total, and corrections. Several corrections in a row for the same player are one entry.
- **Players**: joined, left, removed, disconnected, reconnected, buzzed, judged as correct or wrong, banned, allowed again, logged in, freed, answer revealed, turn, right, wrong, strike given or taken back, out
- **Media**: started, stopped, restarted, ended, hidden, shown, and effects finished early, with the name of the file. Hiding something is not mentioned if it only follows from stopping it.
- **Timer**: started with its length, stopped, run out
- Typing, moving a pin, seeking and the volume are not logged.
- Each entry has the time of day and the time since the start of the round. They are grouped by game and round, and each kind can be hidden. The list follows the latest entry, unless the host has scrolled up.
- The log is part of the progress file and the backup, and continues after resuming. If the page is closed during a round, the last entries of this round can be missing.

### Saving
Only Chrome and Edge allow a website to repeatedly write to a file the user has chosen.

| | Chrome, Edge | Other browsers |
| --- | --- | --- |
| Creator | Writes directly into the opened file. A new battle asks once for a location. | Every save downloads the .battle file. |
| Battle progress | Host chooses the .bpg file once, it is then updated automatically. | Host can download the current .bpg file with a button at any time. |

In all browsers, the progress is also saved as a backup in the browser storage of the host.

Progress is saved when the battle starts, after each finished round and game, after each score correction, and when the battle ends. If writing the file fails, the host sees a warning, the battle continues, and the backup is still written.

A resumed battle continues at the start of the round that was interrupted, after the announcement and intro of the game. Points of all finished rounds and all corrections are kept, but not those that were already given in the interrupted round. If the battle was interrupted on a GameResults screen, it continues there.

## Games
The first game to be implemented is a simple question-answer game. The host asks a question and players answer, either by buzzer, by typing, by choosing, by estimating or on a map. See [docs/spec/simple-question-answer.md](docs/spec/simple-question-answer.md).

In the second game, players take turns, and whoever makes too many mistakes is out. See [docs/spec/taking-turns.md](docs/spec/taking-turns.md).

In the third game, many small questions or items follow each other by themselves, and the app judges what players do. See [docs/spec/quick-succession.md](docs/spec/quick-succession.md).

### Rounds that are skipped
Rounds of a game can share content, which can be used up, e.g. the [shared list of questions](docs/spec/quick-succession.md#questions-and-the-shared-list). A round for which nothing is left is skipped, also if it is a tiebreaker round. Skipped rounds do not count: neither for the number of rounds that everyone sees, nor for a game that ends after a certain number of rounds or as soon as nobody can catch up. If no other round is left, the game ends as if everything had been played. The log tells the host about it, and keeps the numbers of the rounds that they have in the Creator.

## Out-of-scope and considerations
These things will be implemented at a later date, but it might be helpful to keep them in mind when making architectural decisions:
- Players may enable a webcam (use a blank avatar for wherever a cam would go)
- Any more games than the defined ones
- Players can form teams
- Support for mobile devices (expect the players to be on computer)
- Music and sound effects of the app itself. Video and audio that are part of a question do play with sound.
- Sound effects and typing sounds (their volume can already be set)
- An editor for skins in the Creator
- Sending the .battle file from the host to the players. As every player has the file, it is technically possible for them to look up the answers. This is accepted.

## Confirmed details
These details are easy to overlook or could be mistaken for an oversight. They are intended.

1. The username is remembered, and the InitialPopup is skipped from the second visit on.
2. Only the announcement ends by itself. All rounds, including the first one, are started by the host.
3. A logged in answer cannot be changed anymore, unless the host frees it. Answers that were typed but not logged in count as soon as answering is closed, by the host or by a timer.
4. "Stop" on a video or audio keeps the position, "play" continues from there, "restart" begins from the start.
5. The unit dropdown of estimation questions does not preselect the unit of the solution, as this would be a hint. With the setting "Same unit", players do see it, which is intended.
6. Numbers are always grouped by thousands, which also applies to years ("1 990"). Only the year of a date is not grouped.
7. A player who lost their browser data can take back their place by using the same username, if the host confirms it.
8. On a flat map, a pin that looks closer does not have to be closer, as distances are those on the globe.
9. The Creator sends the text of a search to OpenStreetMap, but only when clicking the button. During a battle, nothing is requested from other services.
10. The libraries listed in [architecture.md](docs/spec/architecture.md) beyond React, TypeScript and PeerJS.
