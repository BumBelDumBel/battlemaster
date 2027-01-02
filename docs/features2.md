# UI & Feature Update

Changes to the Creator, tiebreaker rounds for all games, and a settings popup. Extends [SPEC.md](../SPEC.md).

## 1. General

### 1.1 Deleting

- The buttons "Delete round" and "Delete game" are red, and so is the confirm button in their popup.
- The popup "Are you sure" has a checkbox "Do not warn me anymore this session". If it is ticked and the deletion is confirmed, later deletions happen immediately. Cancelling the popup does not save the checkbox.
- The setting is separate for rounds and games: ticking it for rounds does not silence the popup for games.
- It is only kept in memory. After leaving the Creator, reloading the page, or opening or creating another battle, the popup appears again.

### 1.2 Undo and redo

- **Ctrl+Z** undoes the last change in the Creator, **Ctrl+Y** or **Ctrl+Shift+Z** redoes it (Cmd on a Mac). There are also two buttons in the top bar of the Creator, which are disabled if there is nothing to undo or redo.
- Covers every change to the battle: deleting, adding, duplicating, moving, shuffling, typing, settings, imported files and skins, editing several rounds, and creating rounds from media. An accidentally deleted game comes back with all of its rounds and media.
- One action is one step. Continuous typing in the same field is also one step. Editing several rounds at once is one step, and so is creating rounds from media.
- Details:
    - The shortcuts work the same inside of text fields, and replace the undo function of the browser there.
    - After undoing or redoing, the Creator shows the place that was changed.
    - At least the last 100 steps are kept. Saving does not clear them, leaving the Creator does.
    - Undoing back to the saved state shows "All changes saved" again.
    - While a popup is open, the shortcuts do nothing.

### 1.3 Local error messages

- The large error and warning block at the top of all Creator pages is removed. Instead, the affected field becomes red and shows the message directly below it.
- **When a field becomes red:** an empty required field in a newly added game or round starts neutral. It becomes red after the user has left it empty, or when coming back to the page later. Everything in an opened file is marked right away. Invalid values and warnings are shown immediately.
- The warning triangles in the menus stay and always show the current state immediately, as does the page "Errors" (see 2.3). The gear of the general settings gets a triangle as well, for problems of the battle itself.
- Errors prevent hosting and are red. Warnings do not, and use the existing yellow warning color for field and triangle.
- Problems without a field of their own are shown here:

| Problem                                | Place                                                               |
| -------------------------------------- | ------------------------------------------------------------------- |
| The battle has no games                | "Overview" page, in place of the list                               |
| The game has no rounds                 | Game settings, and at "Add round"                                   |
| Too few or too many players for a game | At the minimum or maximum number of players in the general settings |
| A media file is missing                | At the media block, logo or background                              |
| A file used by the skin is missing     | At the skin                                                         |
| Saving failed                          | Stays as a message at the top, as it does not belong to a field     |

- The HostPopup keeps its list of problems, as nothing can be edited there.

### 1.4 New warning for "Best of"

- "First to reach" already warns if the value cannot be reached. "Best of" now also warns if its value is higher than the number of existing games or rounds, e.g. "Best of 3 is set, but there is only 1 game."
- This applies to the win condition of the battle and of every game.
- Tiebreaker rounds do not count for either warning.

### 1.5 Settings popup

The settings button at the top right opens a small popup below it, everywhere the top bar exists (Creator, lobby, in game). It closes with another click on the button, a click outside, or Escape.

It contains three volume sliders:

| Slider               | Function                                                                                |
| -------------------- | --------------------------------------------------------------------------------------- |
| Sound Effects        | Only saves a value, not implemented yet                                                 |
| Typing Sounds        | Only saves a value, not implemented yet                                                 |
| Game Question Sounds | Volume of videos and audios. The same value as the slider directly at a video or audio. |

- All values are only for the local user and are remembered in the browser. "Game Question Sounds" takes over the volume that is saved today. The new ones start at 70 %.
- The volume slider in the top bar is removed. The one directly at videos and audios stays.
- In game, the hidden top bar stays visible as long as the popup is open.

## 2. General settings

The middle column, which is empty for the general settings today, gets three entries: **General**, **Overview** and **Errors**.

### 2.1 General

All settings that are currently under "General settings".

### 2.2 Overview

- A list of all games in their order, each with number, title, game type and number of rounds. Tiebreakers are listed separately, e.g. "12 rounds + 2 tiebreakers".
- Each game has a button that opens its settings page.
- The list is only for viewing. Reordering stays in the left column.

### 2.3 Errors

- A table of all errors and warnings of the whole battle: severity, place (e.g. "Game 2, round 4") and message. Errors come first.
- Each row has a button that opens the right page, scrolls to the field and focuses it. The field is red then, even if it has not been touched before.
- If there are no problems, the page says so. The menu entry has a triangle as long as there are any.

## 3. Tiebreaker rounds

Belongs to the engine and not to a single game type, so that every game can use it.

### 3.1 Playing

- Tiebreaker rounds are not part of the regular rounds. They do not count towards the number of rounds, nor for "First to reach", "Best of" or the check whether someone can still be caught up with.
- When a game ends according to its win condition and two or more players are tied for first place, the tiebreaker rounds are played one after another, in their fixed order. This also applies if everyone has 0 points, or if a "First to reach" game ends early with a tie.
- **All players take part**, not only the tied ones. Points count normally, so another player can catch up and even win.
- After each tiebreaker round, when the host moves on:
    - One player alone in first place wins the game. The remaining tiebreaker rounds are skipped.
    - Still a tie, and there are tiebreaker rounds left: the next one is played.
    - Still a tie, and none are left: the existing popup for choosing the winner appears.
- **Host:** if there is a tie and a tiebreaker is left, the main button is "Start tiebreaker". A smaller second button "Decide directly" opens the popup for choosing the winner instead. Closing that popup leads back to this choice.
- Score corrections work as usual. If one of them resolves the tie before the host moves on, no tiebreaker is played.
- Everyone sees "Tiebreaker 1" instead of the round number. There is no new announcement or intro. The intro of the game does not mention that tiebreakers exist, but explains all answer types that occur in them.
- A tie at the end of the **battle** is not affected. The host still decides it in the popup.
- Saving and resuming also works in the middle of tiebreaker rounds: the interrupted one is played again from the start.

### 3.2 Creating

- The list of rounds gets another separator, with the tiebreaker rounds below it, numbered separately (T1, T2, ...). The section is always visible, so that something can be dragged into it even if it is empty.
- A round becomes a tiebreaker by dragging it below the separator (also with Alt and the arrow keys), or with the checkbox "Tiebreaker" at the very bottom of the round. The checkbox moves it to the end of the other section.
- "Randomize order" only shuffles the regular rounds. Tiebreaker rounds stay in place.
- "Add round" always adds a regular round. Duplicating a tiebreaker creates another tiebreaker.
- A game still needs at least one regular round. Tiebreaker rounds are checked for errors like all others.

### 3.3 File formats

- Whether a round is a tiebreaker is saved in _game.json_ in a way that is the same for all game types. The `.bpg` file has to be able to point to a tiebreaker round.
- No backwards compatibility is needed, as the app is still at a very early stage. No migration has to be written for older `.battle` or `.bpg` files.

## 4. Editor for simple question-answer

### 4.1 Order of the fields

1. Title row: "Round 1", followed by the field for the short name, then the buttons for duplicating and deleting. The round number stays visible.
2. Question
3. Answer
4. Answer hint
5. Separator
6. Answer type with all of its options, including the unit for estimations
7. Checkbox "Tiebreaker"

### 4.2 Question

- There is exactly one text block at the very top. It cannot be moved or removed, and no other one can be added.
- Below, a "+" opens the file dialog for adding media. The type (image, video, audio) is detected by the file ending and no longer chosen beforehand. Several files can be chosen at once.
- Media blocks can still be reordered, replaced and removed. A replacement can have a different type.
- **Drag & drop:** files dropped on the question are added as new media blocks. A file dropped on an existing block replaces it. Logo and background support it as well. The area is highlighted while dragging. A file that is dropped next to it is ignored, instead of being opened by the browser.
- Files that are not supported or not playable show the existing messages at the question. The other files are added anyway.
- A question is valid if it has a text **or** at least one media file. Only a question without both is an error. An empty text is not written into the file.
- How the question is saved and displayed in game does not change. The limit to one text is intentionally only part of the Creator.
- The Creator does not open files that have a question with several text blocks. It shows an understandable message that names the game and the round. Nothing is merged or converted.

### 4.3 Defaults

- In addition to the answer type, the defaults have fields for question text, answer and answer hint. The question only has a text there, no media.
- They are copied into every new round. As before, changing them does not affect existing rounds.
- The fields may be empty, this is never an error.
- When the answer type of the defaults is switched, the default answer behaves like the one of a round: it is kept if it is valid for the new type.

### 4.4 Create multiple rounds from media

A button on the "Defaults" page.

1. The file dialog opens, and several media files of any supported type can be chosen.
2. A popup shows the number of files and these fields, filled in with the defaults: short name, question, answer, answer hint, and the answer type with its options. The short name is prefilled with `%title%`.
3. After confirming, one regular round is created per file, at the end of the regular rounds and sorted by file name. Its question is the text followed by the file.

- `%title%` can be used in any text field, also several times and together with other text. It is replaced with the file name without its ending, e.g. `Mona Lisa.jpg` becomes "Mona Lisa".
- **Estimation:** the answer field of the popup also accepts `%title%`, which is then converted to a number (`1990.jpg` becomes 1990). If the file name is not a number, the round is created without an answer and is listed as an error.
- `%title%` is only replaced here. In rounds that are added normally, it stays as it is.
- Changes in the popup are not saved as new defaults.
- Files that are not supported or not playable are skipped and listed afterwards. All others are still created.
- Cancelling creates nothing.

## 5. Editing several rounds at once

Works like selecting files in a file manager, within the rounds of one game. Regular and tiebreaker rounds can be selected together.

### 5.1 Selecting

| Click on a round    | Effect                                                                      |
| ------------------- | --------------------------------------------------------------------------- |
| Without a key       | Selects only this round and clears the previous selection                   |
| Ctrl (Cmd on a Mac) | Adds the round to the selection, or removes it                              |
| Shift               | Selects everything from the last round clicked without Shift up to this one |
| Ctrl + Shift        | Adds this range to the existing selection                                   |

- Any other menu entry also clears the selection.
- If only one round is left in the selection, the normal page of that round is shown. The last one cannot be deselected.

### 5.2 The combined round

With two or more rounds selected, the right side shows one combined round, with the number of selected rounds as title.

- If all rounds have the same value, it is shown. Otherwise, the field is empty with the placeholder "multiple". Checkboxes show the state in between.
- As soon as a value is entered, it overwrites the value of all selected rounds. Just focusing and leaving a field changes nothing.
- This applies to short name, question text, answer, answer hint, answer type with its options, and tiebreaker.
- **Answer type:** if the types differ, the options of the types are hidden until a type is chosen for all. If estimations are mixed with other types, the answer cannot be edited until then either. When switching the type, each round keeps its answer if it is valid for the new type.
- **Media:**
    - "+" and drag & drop add the new files to every selected round, without removing anything.
    - If all rounds have identical media, it is shown and can be replaced, reordered and removed for all of them.
    - If the media differs, it says "multiple" and stays untouched.
- **Errors:** a field is red if at least one of the selected rounds has a problem there, together with the number of affected rounds.

### 5.3 Actions for the selection

- **Delete:** deletes all selected rounds, after one confirmation that names their number. The checkbox from 1.1 for rounds also applies here.
- **Duplicate:** inserts copies of all selected rounds in the same order. They come after the last selected round of their section, and are selected afterwards.
- **Drag:** dragging one of the selected rounds moves the whole selection and keeps its order, also into or out of the tiebreaker section. Dragging a round that is not selected only moves that one.

## 6. Other

- Do not add or commit this file.
- When implementing, update the documents that are affected: `SPEC.md` (ties, top bar, Creator, settings button in "Out-of-scope"), `docs/spec/simple-question-answer.md` (editor), `docs/spec/file-formats.md` and `docs/skinning.md`.
