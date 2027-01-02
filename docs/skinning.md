# Skins

A skin changes the look of a battle. It is a single file named `skin.css` at the root of a `.battle` file, and is active for everyone from the Lobby up to and including the BattleResults. The main menu and the Creator always keep the default look. A single game can also have a skin of its own, see [Skins for single games](#skins-for-single-games).

A complete example is in [examples/example-battle/skin.css](../examples/example-battle/skin.css). The background image and the logo of a battle do not need a skin, they are chosen in the Creator.

## Adding a skin to a battle

1. Write a `skin.css`.
2. In the Creator, open **General settings** and choose **Import skin.css**. Then save.
3. If the skin uses files such as fonts or images, they are listed below it. Choose **Add files**, or drop them there. They are assigned by their name, so `url(assets/fonts/runes.woff2)` needs a file named `runes.woff2`. Files that are not used by the skin are not added.

To try out a skin quickly, host the battle, and edit the styles with the developer tools of the browser.

## Rules

- **Your styles always win.** The styles of the app are in a weaker cascade layer (`bm-app`) than those of a skin. A simple `.bm-question { ... }` is enough, `!important` is not necessary.
- **Only use what is listed here.** Classes that do not start with `bm-` change with every version of the app.
- **Files:** `url(assets/...)` refers to the files that were added to this skin. In the `.battle` file, which is a normal zip file, they are in the `assets` folder next to the `skin.css`. `data:` addresses also work.
- **Nothing is loaded from the internet.** Other addresses and `@import` are removed, and are additionally blocked by the browser. Fonts have to be part of the battle.
- **Sizes** should be in `rem`. One `rem` grows and shrinks with the window, so the layout looks the same on every 16:9 screen.
- Do not hide or cover anything that is needed for playing, and check the skin with 8 players.

## Skins for single games

In the settings of a game, you can choose a background image and import a `skin.css` just for this game. Both are active from the announcement of the game up to and including its GameResults.

- The skin of the battle stays active, so the one of the game only needs what is different. Everything described here works the same in both.
- If both set the same thing, the game wins, no matter how specific the selectors are. This is done with cascade layers: `bm-app` for the app, `bm-battle` for the background image and skin of the battle, and `bm-game` for the background image of the game. The skin of a game is outside of all layers.
- Do not use `!important` in the skin of a battle. It would also win over the skins of games.
- The background image of a game replaces whatever the skin of the battle has done with `bm-background`.
- Each skin has its own files. A game cannot use those of the battle.

## Variables

Many skins only need to change these. The defaults are in [variables.css](../src/presentation/styles/variables.css).

```css
:root {
    --bm-color-background: #1d0f08;
    --bm-color-accent: #e8a33d;
    --bm-font-display: 'Papyrus', serif;
}
```

### Colors

| Variable                                                                                           | Used for                                                                      |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `--bm-color-background`                                                                            | Background of the page                                                        |
| `--bm-color-backdrop-light`, `--bm-color-backdrop-glow`                                            | Spotlights and glow in front of the background. `transparent` turns them off. |
| `--bm-color-surface`                                                                               | Question, popups, top bar                                                     |
| `--bm-color-surface-raised`                                                                        | Buttons and the desks of the players                                          |
| `--bm-color-surface-sunken`                                                                        | Input fields and points                                                       |
| `--bm-color-overlay`                                                                               | Darkens everything behind a popup                                             |
| `--bm-color-border`                                                                                | Borders and dividers                                                          |
| `--bm-color-text`, `--bm-color-text-muted`                                                         | Normal and less important text                                                |
| `--bm-color-accent`                                                                                | The most important color: main buttons, solution, winners, whoever has buzzed |
| `--bm-color-accent-text`, `--bm-color-accent-edge`                                                 | Text on the accent color, and the lower edge of such buttons                  |
| `--bm-color-own`                                                                                   | The own tile                                                                  |
| `--bm-color-match-point`                                                                           | Whoever could win the game or the battle next                                 |
| `--bm-color-correct`, `--bm-color-correct-text`, `--bm-color-correct-edge`                         | Correct answers                                                               |
| `--bm-color-wrong`, `--bm-color-wrong-text`, `--bm-color-wrong-edge`                               | Wrong answers and errors                                                      |
| `--bm-color-buzzer`, `--bm-color-buzzer-light`, `--bm-color-buzzer-edge`, `--bm-color-buzzer-text` | The buzzer: surface, reflection, lower edge, text                             |
| `--bm-color-focus`                                                                                 | Outline of the element that is focused by keyboard                            |
| `--bm-color-avatar-1` to `--bm-color-avatar-8`, `--bm-color-avatar-host`                           | Avatars, by position of the player. They repeat after 8 players.              |

### Maps

For rounds that are answered on a map. Only plain colors are possible. The physical map is a picture, so its colors stay the same.

| Variable                                   | Used for                                          |
| ------------------------------------------ | ------------------------------------------------- |
| `--bm-map-water`, `--bm-map-land`          | Water and land                                    |
| `--bm-map-border`, `--bm-map-state-border` | Borders of countries and of their states          |
| `--bm-map-outside`                         | Covers everything outside of the playable section |
| `--bm-map-target`                          | The solution                                      |
| `--bm-map-way`                             | Lines from the pins to the solution               |

### Fonts

| Variable                                                     | Used for                                                                  |
| ------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `--bm-font-display`, `--bm-font-weight-display`              | Titles, points, large buttons                                             |
| `--bm-letter-spacing-display`, `--bm-text-transform-display` | The same. Use `none` as text transform to get rid of the capital letters. |
| `--bm-font-body`                                             | Everything else, including the question                                   |

An own font is added like this:

```css
@font-face {
    font-family: 'Runes';
    src: url('assets/runes.woff2');
}
```

### Spacing, borders and shadows

| Variable                                                                         | Used for                                                             |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `--bm-space-xs`, `--bm-space-s`, `--bm-space-m`, `--bm-space-l`, `--bm-space-xl` | All spacings                                                         |
| `--bm-border-width`                                                              | All borders                                                          |
| `--bm-radius-s`, `--bm-radius-m`, `--bm-radius-l`                                | Rounded corners: fields; desks and lists; question, boxes and popups |
| `--bm-radius-button`                                                             | Rounded corners of buttons                                           |
| `--bm-edge-depth`                                                                | Height of the lower edge of important buttons. All others are flat.  |
| `--bm-shadow-raised`, `--bm-shadow-popup`                                        | Shadows                                                              |

### Images

| Variable                 | Used for                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `--bm-battle-background` | The background image. The app sets it to the one that was chosen in the Creator, but a skin can override it. |
| `--bm-background-dim`    | Color in front of the background image, so that texts stay readable                                          |
| `--bm-announcement-dim`  | Darkens host and players behind the announcement of a game                                                   |

## Class names

Data attributes in the last column only exist while they apply, e.g. `.bm-player-tile[data-buzzed]`.

### Everywhere

| Class                                                                          | Element                                                                                                                                                                                                       | Data attributes                                                                            |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `bm-app`                                                                       | The whole app                                                                                                                                                                                                 |                                                                                            |
| `bm-background`                                                                | Background behind everything                                                                                                                                                                                  |                                                                                            |
| `bm-battle`                                                                    | Everything from the Lobby to the BattleResults                                                                                                                                                                | `data-phase`: `lobby`, `announcement`, `intro`, `round`, `gameResults`, `battleResults`    |
| `bm-top-bar`, `bm-top-bar-title`, `bm-back-button`, `bm-settings`, `bm-volume` | Top bar and its parts, and the settings that open below it. The volume is part of the settings, and of videos and audios. After the Lobby, it only appears when the mouse is at the upper edge of the screen. |                                                                                            |
| `bm-context-menu`                                                              | Menu for a right click, only for the host                                                                                                                                                                     |                                                                                            |
| `bm-ping`                                                                      | The ping in the upper right corner, only for players                                                                                                                                                          |                                                                                            |
| `bm-question-timer`                                                            | The time since the round has started, in the upper right corner, only for the host                                                                                                                            |                                                                                            |
| `bm-log-button`, `bm-log`, `bm-log-entry`                                      | The button below it, the log at the side, and one of its entries, only for the host                                                                                                                           | `data-kind` for an entry: `battle`, `game`, `round`, `points`, `players`, `media`, `timer` |
| `bm-popup`, `bm-popup-title`                                                   | Popups                                                                                                                                                                                                        |                                                                                            |
| `bm-notice`                                                                    | Messages, e.g. about a lost connection                                                                                                                                                                        | `data-tone`: `info`, `warning`, `error`                                                    |
| `bm-button`                                                                    | Buttons                                                                                                                                                                                                       | `data-look`: `normal`, `primary`, `correct`, `wrong`                                       |
| `bm-icon-button`                                                               | Buttons that only consist of an icon                                                                                                                                                                          |                                                                                            |
| `bm-field`, `bm-field-label`, `bm-input`                                       | Input fields with their label                                                                                                                                                                                 |                                                                                            |
| `bm-date-field`                                                                | Field for a date                                                                                                                                                                                              |                                                                                            |
| `bm-color-field`, `bm-color-preview`                                           | Selector for a color, and the chosen color in it                                                                                                                                                              | `data-empty` for the preview: nothing was chosen yet                                       |
| `bm-number-field`, `bm-dropdown`                                               | Special kinds of input fields                                                                                                                                                                                 |                                                                                            |
| `bm-dropdown-list`                                                             | List of a dropdown in which something can be searched                                                                                                                                                         |                                                                                            |
| `bm-choices`, `bm-choice`                                                      | A group of options that are all visible, e.g. the length of the timer, and one of them                                                                                                                        |                                                                                            |
| `bm-switch`                                                                    | Something that is on or off                                                                                                                                                                                   |                                                                                            |
| `bm-icon-badge`                                                                | The round icon next to the title of a popup                                                                                                                                                                   |                                                                                            |

### Lobby

| Class                                                       | Element                                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `bm-lobby`                                                  | Main area with logo and description                                                           |
| `bm-battle-logo`, `bm-battle-name`, `bm-battle-description` | About the battle. The name is only shown if there is no logo.                                 |
| `bm-join-code`                                              | Box with the join code, only for the host                                                     |
| `bm-player-count`                                           | How many players are there and can join, only for the host. `data-status`: `tooFew` or `full` |

### Players

| Class                                   | Element                                                                              | Data attributes                                                                                                                                                                                                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bm-player-row`                         | All players                                                                          | `data-crowded`: more than 8 players                                                                                                                                                                                                                                    |
| `bm-player-tile`                        | One player                                                                           | `data-own`, `data-disconnected`, `data-file-missing`, `data-not-ready`, `data-ready`, `data-buzzed`, `data-answered`, `data-correct`, `data-wrong`, `data-banned`, `data-turn`, `data-out`; `data-match-point`: `game` during a round, `battle` before the first round |
| `bm-host-tile`                          | The host                                                                             | `data-own`                                                                                                                                                                                                                                                             |
| `bm-player-avatar`, `bm-avatar`         | Frame of the avatar, and the figure itself                                           |                                                                                                                                                                                                                                                                        |
| `bm-match-point-glow`                   | Behind a player who could win next, down to the edge of the screen                   |                                                                                                                                                                                                                                                                        |
| `bm-player-plate`                       | The desk below the avatar                                                            |                                                                                                                                                                                                                                                                        |
| `bm-player-name`, `bm-player-status`    | Name and state                                                                       |                                                                                                                                                                                                                                                                        |
| `bm-player-points`                      | Round points as a number, next to the name                                           |                                                                                                                                                                                                                                                                        |
| `bm-player-dots`, `bm-player-dot`       | Round points as dots below the name, in games with a small number of points to reach | `data-won` for a dot                                                                                                                                                                                                                                                   |
| `bm-player-strikes`, `bm-player-strike` | Strikes on the avatar, in games in which a player is out after some of them          | `data-given` for a strike                                                                                                                                                                                                                                              |

### Game

| Class                                                                    | Element                                                                                                                                 | Data attributes                                                                                                                                                                                 |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bm-announcement`                                                        | The announcement of a game. Covers the whole screen                                                                                     |                                                                                                                                                                                                 |
| `bm-announcement-number`, `bm-announcement-line`, `bm-announcement-name` | Its parts, from top to bottom                                                                                                           |                                                                                                                                                                                                 |
| `bm-announcement-match-point`                                            | Below the name, if someone could win the battle with this game                                                                          |                                                                                                                                                                                                 |
| `bm-intro`, `bm-intro-name`, `bm-intro-rules`                            | The explanation before the first round, with the name of the game and the box with the rules, which can be switched off                 |                                                                                                                                                                                                 |
| `bm-round`, `bm-round-number`                                            | Main area of a round, and the number of the round near the host                                                                         |                                                                                                                                                                                                 |
| `bm-stage`, `bm-side`                                                    | Everything below the top bar in all views from the Lobby on, and the area below the host with everything one can do                     |                                                                                                                                                                                                 |
| `bm-host-buttons`, `bm-host-panel`                                       | Buttons next to the tile of the host, and the box with everything the current step needs. Only for the host                             |                                                                                                                                                                                                 |
| `bm-question`, `bm-question-media`                                       | The text of the question, and the area below it with pictures and clips                                                                 |                                                                                                                                                                                                 |
| `bm-answer-media`                                                        | Pictures and clips of the answer, which are shown with the solution                                                                     |                                                                                                                                                                                                 |
| `bm-answer-previews`                                                     | Small previews of them for the host, below the solution                                                                                 |                                                                                                                                                                                                 |
| `bm-question-text`, `bm-question-image`                                  | Parts of the question                                                                                                                   | `data-long`: texts with more than 160 characters                                                                                                                                                |
| `bm-clip`                                                                | Video or audio                                                                                                                          | `data-kind`: `video`, `audio`; `data-playing`                                                                                                                                                   |
| `bm-enlarge`                                                             | Invisible button on top of a picture or video, which enlarges it                                                                        | `aria-pressed`                                                                                                                                                                                  |
| `bm-clip-controls`, `bm-clip-progress`, `bm-video-cover`                 | Controls below a video or audio (only the volume for players), progress bar, black area instead of a stopped video                      |                                                                                                                                                                                                 |
| `bm-media-cover`                                                         | Black area instead of an image or video that players must not see. That of a video also has the class `bm-video-cover`                  |                                                                                                                                                                                                 |
| `bm-hidden-note`                                                         | Tells the host that players do not see an image or video                                                                                |                                                                                                                                                                                                 |
| `bm-effect-preview`                                                      | Preview of the effects of an image, in the Creator                                                                                      |                                                                                                                                                                                                 |
| `bm-buzzer`                                                              | The buzzer                                                                                                                              | `data-pressed`: pressed, but not confirmed yet; `data-buzzed`: this player was the first                                                                                                        |
| `bm-map`                                                                 | The map behind everything else, or the one in the Creator                                                                               | `data-shape`: `flat` or `globe`; `data-limited`: only a section can be used                                                                                                                     |
| `bm-map-scene`                                                           | Everything in front of the map: question, solution, and the space that is left for the map                                              |                                                                                                                                                                                                 |
| `bm-map-pin`                                                             | The pin of a player with the name                                                                                                       | `data-draft`: not logged in yet; `data-own`                                                                                                                                                     |
| `bm-map-target`                                                          | The solution, if it is a point or circle                                                                                                | `data-own`: can be moved                                                                                                                                                                        |
| `bm-map-corner`                                                          | Corner of a shape that is drawn in the Creator                                                                                          | `data-first`                                                                                                                                                                                    |
| `bm-map-credit`                                                          | Where the outline of the solution is from                                                                                               |                                                                                                                                                                                                 |
| `bm-field-grid`, `bm-field-cell`                                         | The cells of a field                                                                                                                    | `data-covered`: nobody can see it yet, `data-revealed`: with its solution                                                                                                                       |
| `bm-field-large`                                                         | A single cell in large                                                                                                                  |                                                                                                                                                                                                 |
| `bm-field-solution`                                                      | The solution of a cell                                                                                                                  |                                                                                                                                                                                                 |
| `bm-own-texts`                                                           | What the player has typed so far in "Name as many as you can"                                                                           |                                                                                                                                                                                                 |
| `bm-text-lists`, `bm-text-list`                                          | The answers of all players, and those of a single one                                                                                   | `data-hidden`: only the host sees them; `data-result` of each text: `right`, `wrong`, `repeated`                                                                                                |
| `bm-found-list`                                                          | All correct answers with everyone who has found them                                                                                    | `data-found` of each answer                                                                                                                                                                     |
| `bm-unknown-texts`                                                       | Answers that the host has to judge                                                                                                      |                                                                                                                                                                                                 |
| `bm-image-map`                                                           | The picture of "Pin on an image", with everything on it                                                                                 |                                                                                                                                                                                                 |
| `bm-image-pin`                                                           | The pin of a player on a picture                                                                                                        | `data-draft`: not logged in yet; `data-own`: can be moved                                                                                                                                       |
| `bm-image-target`                                                        | The solution on a picture, if it is a point or circle                                                                                   | `data-own`: can be moved                                                                                                                                                                        |
| `bm-image-corner`                                                        | Corner of a shape that is drawn on a picture in the Creator                                                                             | `data-first`                                                                                                                                                                                    |
| `bm-center`                                                              | Area between the players with the buzzer or answer field, only for players                                                              |                                                                                                                                                                                                 |
| `bm-own-answer`                                                          | The own answer after logging in                                                                                                         |                                                                                                                                                                                                 |
| `bm-visualizer`, `bm-visualizer-bar`                                     | Moving bars of an audio                                                                                                                 |                                                                                                                                                                                                 |
| `bm-options`, `bm-option`                                                | The answers of a multiple choice question, and one of them                                                                              | `data-chosen`, `data-correct`, `data-wrong` for an answer                                                                                                                                       |
| `bm-yes-no`                                                              | The two buttons of a yes / no question                                                                                                  |                                                                                                                                                                                                 |
| `bm-found-answers`, `bm-found-answer`                                    | Answers of a multibuzzer that were found, and at the end also the others                                                                | `data-found` for an answer                                                                                                                                                                      |
| `bm-tolerance`, `bm-tolerance-current`                                   | Everything about a growing tolerance, and the current one in large type                                                                 |                                                                                                                                                                                                 |
| `bm-tolerance-steps`, `bm-tolerance-step`                                | All tolerances of the round, and one of them                                                                                            | `data-current`, `data-past` for a step                                                                                                                                                          |
| `bm-guesses`, `bm-guess`                                                 | What was guessed in such a round, and a single guess                                                                                    | `data-correct` for a guess                                                                                                                                                                      |
| `bm-hints`, `bm-hint`                                                    | Everything about a round with hints, and a single hint                                                                                  | `data-hidden` for hints that players have not seen, `data-next` for the next one, which only the host sees                                                                                      |
| `bm-hint-points`                                                         | How many points are still possible                                                                                                      |                                                                                                                                                                                                 |
| `bm-order`, `bm-order-item`, `bm-order-end`                              | All items that are put in order, one of them, and what the ends mean                                                                    |                                                                                                                                                                                                 |
| `bm-order-table`, `bm-order-legend`                                      | Who has put what in which place, and what the letters stand for                                                                         |                                                                                                                                                                                                 |
| `bm-item`, `bm-item-mark`                                                | A text, a picture, or both, e.g. a hint, and its letter or number                                                                       |                                                                                                                                                                                                 |
| `bm-tick-list`                                                           | The list of correct answers of a multibuzzer, only for the host                                                                         |                                                                                                                                                                                                 |
| `bm-board`                                                               | What everyone sees in a round of "Taking turns"                                                                                         |                                                                                                                                                                                                 |
| `bm-board-count`                                                         | How much of a list without places was found                                                                                             |                                                                                                                                                                                                 |
| `bm-list-board`, `bm-list-entry`, `bm-list-detail`                       | The list, one of its places, and the detail of an entry                                                                                 | `data-found`; `data-revealed`: nobody has found it; `data-latest`: has just appeared                                                                                                            |
| `bm-sort-board`, `bm-sort-list`, `bm-sort-pile`                          | Everything that is sorted, the list, and the items that are not in it yet                                                               | `data-dense`: many items; `data-decided`                                                                                                                                                        |
| `bm-sort-item`, `bm-sort-value`, `bm-sort-gap`, `bm-sort-end`            | An item, its value, a place between two items, and what the ends of the list mean                                                       | `data-placed`: not confirmed yet; `data-reference`: in the list from the beginning; `data-revealed`: nobody has found it; `data-latest`; `data-target` of a place: something is dragged onto it |
| `bm-solution-entry`                                                      | x                                                                                                                                       |
| `bm-point-winners`                                                       | Who has got or lost points in the round                                                                                                 |                                                                                                                                                                                                 |
| `bm-countdown-number`                                                    | The remaining seconds, as long as there are more than five                                                                              |                                                                                                                                                                                                 |
| `bm-countdown`, `bm-countdown-tick`                                      | The timer, and one of the ticks for its last five seconds                                                                               | `data-over` for the timer, `data-lit` for a tick                                                                                                                                                |
| `bm-turn-glow`                                                           | Glow at the borders of the screen for the player who was the first, or for all players while a timer is running. Behind everything else | `data-ticking`: the last five seconds of the timer; `data-over`: it has run out; `data-fading`: the turn has ended after that                                                                   |
| `bm-edit-players`                                                        | List in the edit menu, only for the host                                                                                                |                                                                                                                                                                                                 |
| `bm-host-solution`                                                       | Solution and hint, only for the host                                                                                                    |                                                                                                                                                                                                 |
| `bm-solution`                                                            | The solution after the round                                                                                                            | `data-color`: the solution is a color, which is the background                                                                                                                                  |
| `bm-answer`, `bm-answer-details`                                         | Answer above the avatar of a player, and how far an estimation is off                                                                   | `data-state`: `empty`, `draft`, `hidden` (only the host can read it), `blank`, `shown`; `data-correct`; `data-color`: the answer is a color, which is the background                            |

### Results

| Class                                  | Element                                 | Data attributes           |
| -------------------------------------- | --------------------------------------- | ------------------------- |
| `bm-game-results`, `bm-battle-results` | Main area                               |                           |
| `bm-winner`                            | The large text with the winner          |                           |
| `bm-standings`, `bm-standing`          | List of players                         | `data-own`, `data-winner` |
| `bm-finished-game`                     | A game in the list of the BattleResults |                           |

`bm-main-menu`, `bm-creator`, `bm-media-field` and `bm-problems` also exist, but are outside of a battle and therefore out of reach for skins.

## Announcement of a game

The announcement is made purely with CSS, so a skin can replace it. The app always moves on after 5 seconds. To replace the animation, set an own one for the parts, or turn them off with `animation: none`:

```css
.bm-announcement-name {
    animation: approach 3s both;
}

@keyframes approach {
    from {
        opacity: 0;
        transform: scale(0.1);
    }
}
```

Choose an own name for `@keyframes`. Decorations can be added with `::before` and `::after`, e.g. at `.bm-announcement`.
