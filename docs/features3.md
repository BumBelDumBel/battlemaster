# Features & Improvements 3

Bug fixes and additions for the Creator, playing, and skins. Extends [SPEC.md](../SPEC.md).

**Do not commit this file, or any of the other added images in the /docs folder.**

## 1. Bug fixes

### 1.1 Creator: menu columns jump while switching

When hovering switches between the left column (games) and the middle column (rounds), some elements change their height for a short moment while the animation is playing. This looks like a flash.

- Known places: the block "Drag a game here that is only played if the battle is tied." on the left, and the button "Randomize order" on the right (see images).
- Cause: texts are wrapped again for every width in between, so their elements become higher and everything below moves.

![](bug-fix.png)

![](bug-fix2.png)

**Expected**

- Only the width of the two columns is animated. No element in them changes its height or vertical position, neither during the animation nor between the two states.
- Texts are never wrapped again while the width changes. They are cut off or hidden instead.
- Applies to everything in both columns: title of the game, tabs, lists, "Add game", "Add round", "Randomize order", heading of the tiebreakers, the hints in empty sections, and the message for missing rounds. Also check the middle column of the general settings.
- Check it with long game names, with and without rounds, tiebreaker rounds and a tiebreaker game, and with warning triangles. As the animation is too fast to see everything, a test compares the vertical positions and heights during the animation.

### 1.2 Video and audio get out of sync

The more often the host stops and starts a video or audio, the further the players can drift apart.

**Cause:** the host already sends the position with every stop, but everyone only jumps to it if they are more than 0.3 seconds off. Smaller differences stay, and each start adds its own delay on top. So they add up to 0.3 seconds before they are corrected.

**Expected**

- Whenever a clip stops, everyone jumps exactly to the position given by the host, no matter how small the difference is. This includes the host's own player.
- Applies to every way of stopping: the stop button, a buzz, and starting another clip.
- The host stays the only source for the position. It is calculated from the clock of the host, as it is today, so no new message is needed.
- The next start begins at the same position for everyone. What remains is the delay of a single start (difference in latency, and the time the browser needs to begin playing). It must not grow with the number of restarts.
- While a clip is playing, the tolerance of 0.3 seconds stays, so that there are no audible jumps.

### 1.3 Missing warning triangle at the settings of a game

- The tab "Settings" of a game gets the same triangle as the rounds, if something on that page is wrong. Examples: the name is missing, there are no rounds, the win condition cannot be reached, or a file of the game's skin is missing (see 2.6).
- Red for errors, yellow for warnings, as everywhere else. It is also visible while the column is narrow.
- Problems of single rounds are not included, as they have their own triangle. "Defaults" does not need one, because nothing is checked there.

## 2. Additions

### 2.1 Version number

- Shown faintly at the bottom right of the main menu, and nowhere else, e.g. "v0.1.1".
- It is the version in _package.json_, which is also written into saved battles as `appVersion`.
- The last number is raised by one **once per pull request, or once per direct push to main**, no matter how many commits it contains. This update is the first one, and raises 0.1.0 to 0.1.1.
- The number is raised as part of the change itself (_package.json_ and _package-lock.json_). The checks on GitHub fail if the version is not higher than the one before, both for pull requests and for pushes to main.
- The rule is written down in the README.

### 2.2 Start the timer automatically

- New option for the answer type `buzzer` of the simple question-answer game: "Start the timer automatically when someone buzzes".
- If it is on, the existing timer of 5 seconds starts as soon as the host has registered a buzz. If the buzzers open again after a wrong answer, it also starts for the next buzz.
- Everything else about the timer stays the same: the host can restart it, and nothing happens when it runs out.
- It is a setting of the round. Like the other options of the answer type, it is also available in the defaults, when editing several rounds, and when creating rounds from media.
- **Off** in new games, and in all existing rounds.
- It is not shown for typed answers and estimations.
- File format: `autoStartTimer` in the `answerType` of type `buzzer`. If it is missing, it is off.

### 2.3 Question timer for the host

A small clock that shows how long the current question has been going on. Not related to the 5 second timer.

- Only the host sees it, at the top right of the screen, where players see their ping. It is as small and unobtrusive as the ping.
- **Starts** at 0:00 as soon as a round begins, i.e. when players can answer. This also applies to the first round and to tiebreaker rounds. Announcement, intro and results do not show it.
- **Stops** when the round is finished, i.e. the solution and points are final. This is the same for all answer types. It keeps running while someone answers after buzzing, and while answers are revealed.
- After stopping, the final time stays visible until the host moves on. Correcting points does not start it again.
- Format: minutes and seconds (`1:05`), with hours if necessary (`1:02:05`).
- It belongs to the engine, so it works for every future game as well.
- It is neither saved nor sent to players. If a battle is resumed, the interrupted round starts again, and so does the clock.

### 2.4 Rules of a game

The rules in the intro of a game can be changed in its settings.

- New field "Rules (optional)" with several lines in the settings of a game. Each line becomes one point in the list, and empty lines are ignored. Only plain text.
- The text **replaces the automatic lines about the answer types** (e.g. "Buzzer: be the first to buzz ..."). How the game is won and what it is worth are still added automatically below, so that they are always correct.
- If the field is empty, the automatic lines are shown as today. The empty field shows them as a placeholder, so that one can see what would be replaced.
- If the rules are too long for the screen, the list can be scrolled. The button of the host stays visible.
- Works for all game types. File format: optional `rules` (a text) in every _game.json_.

### 2.5 Icon of the overview

The "T" is the symbol for text and does not fit. "Overview" in the general settings gets a **table** instead: a frame with rows and columns, in the style of the other icons.

### 2.6 Skins for single games

A game can have its own skin and background image, e.g. for a battle in which every game has a different theme.

**Playing**

- The skin of the battle stays active. The one of the game is **applied on top of it**, and only changes what it contains.
- If both set the same thing, the game always wins, without needing `!important` or a more specific selector. The order from weakest to strongest:
    1. Default look of the app
    2. Background image of the battle
    3. Skin of the battle
    4. Background image of the game
    5. Skin of the game
- It is active **from the announcement of the game up to and including its GameResults**. Lobby and BattleResults only use the skin of the battle. The same applies when reconnecting or resuming in the middle of a game, and to the tiebreaker game.
- It has to be ready when the announcement starts, so that the look does not change visibly in the middle of it.
- The same rules apply as for the skin of a battle: same variables and class names, nothing from the internet, no `@import`.

**Creator**

- The settings of a game get a field for the **background image** and a section for the **skin**, both like in the general settings.
- Duplicating a game also copies its skin, background image and their files.
- The Creator itself keeps its default look, there is no preview.

**Adding files for skins** (new, for the skin of the battle as well as those of games)

- Until now, fonts and images used by a skin had to be put into the zip file by hand. Now they can be added in the Creator.
- Below an imported skin is a list of all files it uses with `url(assets/...)`, each marked as available or missing. Missing ones are still only a warning.
- Files are added with a button or by dropping them on the section, several at once. They are assigned by their file name.
- If a file with this name already exists for the skin, it is replaced. Files that the skin does not use are not added, and are listed in a message.
- Importing another _skin.css_ keeps the existing files that it also uses. As before, unused files are removed when saving.
- An editor for the CSS itself is still out of scope.

**File format**

```text
[name].battle
    battle.json
    skin.css            skin of the battle
    assets/             its files
    0/
        game.json
        skin.css        skin of the game (new, optional)
        assets/         files of the game, including those of its skin
```

- `url(assets/...)` in the skin of a game refers to the _assets_ folder of this game, not to the one at the root.
- The background image is `assets.background` in the _game.json_, as in the _battle.json_. It is optional and exists for all game types.

## 3. For all of the above

- Every new field and file is optional, so existing `.battle` and `.bpg` files keep working. `formatVersion` stays 1, and no migration is needed.
- All changes in the Creator can be undone and redone.
- Update the documentation: [SPEC.md](../SPEC.md), the files in [docs/spec](spec), and [skinning.md](skinning.md) (skins of games, adding files in the Creator, class name of the question timer).
- Add tests for the changes, and run `npm run check` at the end.
