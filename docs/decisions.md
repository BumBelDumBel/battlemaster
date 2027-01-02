# Decisions beyond the specification

What was added, interpreted or done differently while implementing the first version.

## Architecture

- **A game consists of two parts.** The logic (`GameLogic`) belongs to the application layer, the interface (`GameUi`) to the presentation layer. With one object for both, the host logic would depend on React.
- **Texts of a game are in the folder of the game**, and all others in one file. Otherwise, adding a game would mean changing a common file.
- **Styles of the app are in a cascade layer.** Skins of a battle are in a stronger one, and skins of a game in none. So the skin always wins over the app, and the game over the battle, without `!important`.
- **The layer rule is enforced by the linter.**
- **TypeScript 6 instead of 7**, because the type-aware linter does not support 7 yet.
- **Everything is sent as JSON text** and validated with Zod on arrival, on both sides.

## File format

- `.bpg` has one additional, optional field: `currentGame.moveOnPending`. It is set if a round is finished, but the host has not moved on yet. Otherwise, the points could already have decided the game, and it would still continue after resuming.

## Protocol

- Two additional messages: `waitForHost` (the host is being asked whether it is really this player) and `replaced` (the same player has joined in another tab). Without the second one, two tabs would take the connection from each other forever.
- Players also notice when the host is silent for 10 seconds, not only the other way round.
- The host checks the fingerprint of a player's file itself, instead of trusting the player.
- Players only know each other by position (`p1`, `p2`, ...). The secret id that is needed for coming back is only known to the host.

- Before hosting or joining, the app checks whether the browser offers any address for a connection, and warns if not. Otherwise, browsers that block WebRTC would only show a vague error after 15 seconds, or none at all for the host.
- The preset servers of PeerJS are used as specified, but only its signaling server and the STUN server of Google work. Its TURN servers do not exist anymore, so there is currently no relay for difficult networks.
- "Check browser" in the main menu is an addition to the specification. It lists the limitations of the browser, and its connection test hosts and joins something under a random code. To find out how the router behaves, it needs a second opinion, so it also asks the STUN server of Cloudflare, but only if no own servers are configured. The result contains no addresses, so that it can be passed on.

## Behavior

- Host and Creator
    - Chrome and Edge require a location for the progress file before the lobby opens. If a battle is resumed from a `.bpg` file, this file is continued.
    - The browser storage keeps the three most recently used battle files.
    - The Creator holds all media in memory, because a file cannot be read anymore once it has been overwritten. Very large battles need as much memory.
    - A file that is used by a skin but missing is only a warning.
- Players
    - The name of the host is also taken.
    - Removed players cannot join the same lobby again. In the lobby of a resumed battle, nobody can be removed.
    - After resuming, all connected players have to get ready again. A resumed round starts with the announcement and the intro of the game, so nobody is thrown right back into a question.
- Right click
    - A game describes what the host can do with a player as a list (`playerMenu`), and the battle adds the points. So every game gets the menu without knowing about it.
    - Menus are popovers of the browser, so that they are on top of enlarged pictures. They close on their own terms (`manual`), as some browsers open them when the mouse button is pressed, and would close them when it is released.
    - Firefox always shows its own menu with Shift. Blocking it is no real protection anyway, as players have the file.
- Results
    - After the last game, the battle goes directly to the BattleResults, unless it is tied. Then the results of the game stay until the host finishes the battle.
    - If a battle is resumed after a tie, but before its tiebreaker round, the host still has the choice between playing it and deciding directly.
    - The dialog for a tie can be closed, so that the host can correct points first.
    - With a single player, `bestOf` does not end early.
- Rounds
    - The bars of an audio are calculated from the file, and not from what is being played. This way, the browser cannot mute the sound because of them, and they do not depend on the volume.
    - The ticks of the timer turn red when it has run out.
    - The host cannot end a round anymore once the solution is revealed. Confirming without selecting anyone has the same effect.
    - Allowing a player to buzz again also removes the mark for the wrong answer.
- What a round gives is a list of changes and not a sum, so that points can change while it is going on, and every single deduction stops at 0.
- A round has no clock of its own. It tells the session of the host when something happens by itself, and is woken up then. It is also told when someone connects or disconnects.
- Players who have to wait for the next step are banned until then, and the round remembers that this ends by itself. So the host can allow them earlier, or ban them for good, with the same button as always.
- Going on by hand before the growth was started also starts it.
- As soon as the first place of an order is revealed, the orders of all players are revealed as well. Otherwise, somebody could be compared with a solution that is already known.
- The result of an order also shows how many items each player has in the right place.
- "Name as many as you can" compares texts without accents and punctuation, but symbols count, so that "C" and "C++" are different.
- Years are off by "3 years too late" instead of "+3", like dates.
- The date selector is the one of the browser, so the order of day and month depends on its language.
- Players have the .battle file, so the correct options of a multiple choice question are not sent separately. They are only shown with the solution.
- The log contains names instead of ids. Names are unique and never change during a battle, so they also work for players who have left the lobby.
- The log takes space from everything else instead of covering it, as the host needs the whole right side.
- A correction that is taken back right away disappears from the log.
- The logic is also woken up when a timer runs out that closes nothing, only so that the log can mention it.
- The question timer is measured by the session of the host, and neither saved nor sent to players.
- In the intro, a game only explains what occurs in it, e.g. nothing about buzzers if there is no round with a buzzer.
- In browsers that cannot update the progress file, the button to download it is part of the hidden top bar.
- Numbers have at most 15 significant digits. More cannot be represented exactly.
- After a clip has ended, "play" starts it from the beginning.
- Hidden images are not part of the page of a player, and not only covered.
- An enlarged video has a filter that changes nothing visible. Otherwise, Firefox draws it behind the page if there is a second video, depending on the size of the window. Tests cannot find this, as it only happens in a real window with a graphics card.
- Which media are hidden is part of the state of the round, and not calculated from the settings. So the host can overrule them, and nothing else has to know the rules.
- Media of the answer have ids of their own (`a0`, `a1`, ...) next to those of the question. Every app ignores them until the solution is revealed.

## Taking turns

- **All kinds of rounds share one reducer** for turns, strikes, the timer and the end. A kind only says whether a move is possible, whether it is right, whether anything is left, and what is missing. All of them describe a move with two numbers: what was placed, and where.
- **Whoever gets back a strike also gets back the turn** if nothing else has happened since. Otherwise, a wrong click would cost the player the turn. Older strikes do not change whose turn it is.
- **The list of `sort` is read like a text** instead of being a column, as 20 items only fit this way. The places between the items are always visible, so nothing moves when the host chooses an item.
- Everyone calculates the list from the places of the moves. They are positions in the list at that moment, so they say nothing about values.
- **Pairs of `match` are compared by their contents** and not by their positions, as the same item can occur several times. Each pair only counts once.
- **The log does not name what was placed wrongly**, as not even the host should see earlier mistakes.
- What was shown after the decision disappears again if the round goes on.
- The protocol has the same version as before, as an older app cannot open a battle with this game anyway.

## Quick succession

- **The succession is one logic for all kinds of rounds in which things follow each other by themselves**: countdown, time and pause. What happens with a question or item is up to the kind.
- **The host only stores when a step ends**, and the app wakes up the round at that moment. Players calculate what is left with the clock of the host. So nothing has to be sent while the time runs.
- **The half second for late buzzes is also the gap between two items.** A buzz names its item, so one that is even later is ignored instead of counting for the next one.
- **Players get positions instead of contents**, as they already have the file of the battle. What they are not supposed to know yet is not in their view: how many items there are, and whether an item without a buzz was a liar.
- **A pause during the countdown begins at once**, as nothing is shown that someone could think about.
- **A round says itself whether it can be played** with what is left (`canPlayRound`), and the battle skips all others. Skipped rounds are remembered in the battle, and the remaining ones are calculated again after every round. So the number of rounds can get smaller during a game.
- **The number of a round is part of the protocol**, which therefore has a new version. Before, apps calculated it from the position in the file, which is wrong after a skipped round. The position still identifies the round, also in the log.
- **Players who were already away get strikes** for missing answers, in contrast to those who have lost the connection during the question. Otherwise, someone who has left could win by not being there.
- **Strikes of "Rapid fire" can only be corrected in a pause.** A pause also begins if the round is decided, so a wrong strike can always be taken back.
- **Ending "Rapid fire" early gives no points**, as nobody has won.
- **Answers for "Rapid fire" are marked on the screen before the host has confirmed them**, as everything has to be fast. The host decides what counts.
- **"Higher Lower" is not a succession.** It only shares items, answers and strikes with the other kinds, as the host sets the pace.
- **Strikes of "Higher Lower" can be corrected at any time**, as no time runs. The round only ends when the host continues, also if it is decided.
- **Pictures are loaded and decoded one item ahead**, without being part of the page.

## Maps

- **MapLibre GL JS** instead of an embedded map: it has a globe and a flat map, and works with own data. An embedded map would need the internet while playing, and shows names.
- **All data is part of the app** (Natural Earth, public domain). `scripts/build-map-data.mjs` and `scripts/build-map-relief.mjs` create it, but only have to run if it should change. The physical map is a single file with an own, very simple structure, so that the web server does not need to support range requests.
- **Some borders differ from the data.** `scripts/build-map-data.mjs` contains the list. Crimea is cut out of Russia with the outlines of its states, before anything is simplified, so that borders of states and countries still match. The other views of Natural Earth would also change many other borders.
- **Every island is simplified on its own.** Otherwise, a third of all islands would be missing, e.g. the main islands of Kiribati.
- **Pins are repeated by the app, not by the library**, which shows every marker only once. So each one contains copies of itself, moved by the width of the world. Areas, lines and dots are repeated by the library.
- **Country groupings are only a shortcut** in the Creator. As a battle contains the countries, changing a grouping never changes a battle.
- **Players take the solution from their file** when it is revealed, as an outline can have thousands of corners. Whether a pin is inside of a country is only checked by the app of the player, as the logic does not know any borders.
- **The search in OpenStreetMap** uses the public server of Nominatim, whose [rules](https://operations.osmfoundation.org/policies/nominatim/) allow one request per second for all users of an app together, and forbid searching while typing. So it needs a click, waits between requests, and remembers results. If the app gets many users, it needs an own server. Everything else in the Creator works without it.
- If maps cannot be loaded or shown, players can still get ready, and are warned instead. The rest of the battle works.

## Effects for images

- **Own shaders with WebGL 2** instead of CSS filters or a library. Filters do not have all effects and cannot be combined in any order, and a library would be large for nine short functions. WebGL 2 is already needed for maps.
- **Everything is calculated from the position in seconds** and a random number, without any state from picture to picture. So stopping, reconnecting and the preview need nothing special, and everyone sees the same.
- One WebGL context draws all images and copies them into normal canvases, as browsers only allow a few contexts at once.
- What the strength means depends on the effect. With evenly shrinking blocks, a pixelated face was only recognized in the last quarter and then all at once, so blocks, blur and flashlight change by the same factor every second. The blocks end at 400 instead of the size of pixels: a faster last part would be noticed with any curve, and with a steady change to pixels, the image would be clear long before the end. With 200, the jump to the original was too visible. In addition, every effect has a curve, as no fixed one fits for all combinations. The preview draws it, so that it can be judged.
- **The chaotic paths of the flashlight only use basic arithmetic**, whose results are the same in every browser. Functions like the sine may differ slightly, which would grow until everyone sees something else.
- The settings of an image with effects are separate from those of a normal one, as it might change from one to the other through its game.

## Look of the app

- Everything uses the same look, which only depends on the CSS variables in _variables.css_: thin lines, round corners, and a tint of a color instead of thick borders. The Creator only has smaller controls, as it is a tool for long work.
- Only the most important buttons have a lower edge and can be pressed down. All others are flat.
- States of a player have a stronger outline than everything else, so that they can be seen from afar.
- What a control looks like depends on what it does:
    - Tiles for the one decision everything else depends on, segments for a few short options, chips for a row of values, and a dropdown only for long lists.
    - Switches for on and off, and chips or tiles with a mark for several things that can be combined.
    - Numbers have buttons for one more and one less.
- All of them are normal radio buttons and checkboxes for the browser, so keyboard and screen readers work as usual.
- Pages go from what is needed to what is optional. Settings without an effect are grayed out if they only depend on another one next to them, and hidden if they belong to something else.
- Choosing something never moves the page, unless it adds or removes fields. Hints that depend on a choice always take up the space of the longest one, and problems of choices are shown next to their label.
- Labels are as short as possible, and the hint below explains the rest.
- Every answer type has its own icon and color, also in the list of rounds.

## Security

- The built website has a Content Security Policy: no scripts from elsewhere, and connections only to the configured PeerServer and the place search of OpenStreetMap. Skins cannot load anything from the internet. The development server does not have it.
