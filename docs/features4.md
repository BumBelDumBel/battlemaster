# Features & Improvements 4

Brings the simple question-answer game closer to feature completion: more answer types, points and timers that can be configured, and settings that rounds inherit from their game. Extends [SPEC.md](../SPEC.md) and [simple-question-answer.md](spec/simple-question-answer.md).

**Do not commit this file.**

**Terms**

- **Buzzer types**: `buzzer`, `multibuzzer`
- **Login types**: `input`, `estimation`, `yesNo`, `multipleChoice`, `color`. Everyone answers at the same time and logs in the answer. Closing, freeing, revealing and automatic login of typed answers work the same for all of them, as they do today for `input` and `estimation`.

## 1. General

### 1.1 Optional rules

- New checkbox in the settings of a game: "Show the rules before the game". It is **on** by default.
- If it is off, the intro only shows the number and title of the game, without the panel. This also hides how the game is won and what it is worth.
- The intro itself stays, and the host still starts the first round with the button.
- The field "Rules" is disabled while the checkbox is off, but keeps its text.
- There is no button for this while playing.

### 1.2 Match point

Shows everyone, including the host, that a player could win the game or the battle next.

**When does a player have match point?**

- If the player would win by getting the most points for a right answer in the coming round (or by winning the coming game), while everyone else gets nothing. "Win" means that the game or battle is over and the player is alone in first place.
- This applies to all win conditions. For `playAll`, it can only happen in the last round or game, for `bestOf` also earlier.
- Several players can have match point at once.
- Bonus points for a perfect hit count as well. Points from wrong answers of others do not. For a `multibuzzer`, a single correct answer counts.
- Tiebreaker rounds and the tiebreaker game follow the same rule.
- With a single player, it is only shown for `firstToReach`.

**Match point of a game**

- The score of the player pulsates with a glow, from the start of the round until it is finished. If points change during the round, it is updated.

**Match point of the battle**

- The announcement of the game also shows "Match point" and the names of the players. The announcement still takes 5 seconds.
- In the intro, the tiles of these players glow, also if the rules are hidden. The glow ends when the first round starts.

**Look**

- Clearly different from the existing glows for buzzing and logging in an answer.
- If the system is set to reduced motion, the glow does not pulsate.
- Skins can change it, so it needs a stable class name or data attribute in [skinning.md](skinning.md).

### 1.3 Timer rework

**Durations**: 5, 10, 15, 20, 30 and 60 seconds, for all answer types.

**Settings in the Creator** (per round, can be inherited, see [4](#4-inheritance))

| Setting             | Buzzer types                          | Login types                                                                                   |
| ------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------- |
| Start automatically | off (default), or when someone buzzes | off (default), when the first player has logged in, or when only one player is left to log in |
| Duration            | default: 5 seconds                    | default: 30 seconds                                                                           |
| Auto-login          | not available                         | on (default) or off                                                                           |

**Auto-login**

- **On**: when the timer runs out, answering is closed for everyone. Whatever has been entered until then is logged in, exactly as if the host had closed answering.
- **Off**: the timer is only a hint. Nothing happens when it runs out, and the host closes answering.
- For buzzer types, nothing happens when the timer runs out. The host still judges the answer.

**Automatic start for login types**

- Only connected players count. "Only one player is left" needs at least one answer that has been logged in. It also applies if this happens because someone disconnects.
- It happens at most once per round, and never replaces a timer that is already running.
- If all connected players have logged in, the timer disappears, and the host closes answering as usual.

**Manual timer of the host**

- The host cannot change the predefined settings while playing, but can start a timer at any time while someone is answering after a buzz, or while answering is open.
- For this, the host chooses the duration, and for login types also whether auto-login is on. Example: 15 seconds to finalize the answers, then they are closed automatically. Or the same without auto-login, to be more lenient.
- The settings of the round are preselected. The choice only applies to the timer being started.
- Starting a timer replaces a running one, also one that was started automatically.
- A running timer can be stopped by the host. This is needed because it can now close answering.

**Display**

- 5 seconds: the 5 dots, as today.
- Longer: a number counting down. For the last 5 seconds, the dots appear instead of the number.
- The glow only pulsates while the dots are visible, and turns red at the end.

## 2. Answer types

### 2.1 Estimation

#### 2.1.1 Units

New units are **bold**. "Neither" means that a unit is not part of the filters for metric and imperial units.

| Quantity    | Metric                                                                                                                                                                          | Imperial                                                                                   | Neither                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Length      | **picometer (pm)**, **nanometer (nm)**, millimeter, centimeter, meter, kilometer                                                                                                | **inch (in)**, **foot (ft)**, **yard (yd)**, **mile (mi)**                                 | **nautical mile (nmi)**, **astronomical unit (au)**, lightyear                                                                               |
| Weight      | **nanogram (ng)**, **microgram (µg)**, milligram, gram, kilogram, tonne                                                                                                         | **pound (lb)**                                                                             | **solar mass (M☉)**                                                                                                                          |
| Time        |                                                                                                                                                                                 |                                                                                            | **nanosecond (ns)**, millisecond, second, minute, hour, day, week, year                                                                      |
| Temperature | celsius, kelvin                                                                                                                                                                 | fahrenheit                                                                                 |                                                                                                                                              |
| Area        | **square nanometer (nm²)**, **square millimeter (mm²)**, square centimeter, square meter, hectare, square kilometer                                                             | **square inch (in²)**, **square foot (ft²)**, **square yard (yd²)**, **square mile (mi²)** |                                                                                                                                              |
| Volume      | milliliter, liter, cubic meter                                                                                                                                                  | **cubic inch (in³)**, **cubic foot (ft³)**, **cubic yard (yd³)**                           |                                                                                                                                              |
| Speed       | meter per second, kilometer per hour, **kilometer per second (km/s)**                                                                                                           | mile per hour                                                                              | **knot (kn)**, **mach (Ma)**                                                                                                                 |
| **Power**   | **nanowatt (nW)**, **microwatt (µW)**, **milliwatt (mW)**, **watt (W)**, **kilowatt (kW)**, **megawatt (MW)**, **gigawatt (GW)**, **terawatt (TW)**, **metric horsepower (PS)** | **mechanical horsepower (hp)**                                                             |                                                                                                                                              |
| **Data**    |                                                                                                                                                                                 |                                                                                            | **bit (bit)**, **byte (B)**, **kilobyte (kB)**, **megabyte (MB)**, **gigabyte (GB)**, **terabyte (TB)**, **petabyte (PB)**, **exabyte (EB)** |

Conversion of everything that is not a simple power of ten:

| Unit                   | Value                                                                                          |
| ---------------------- | ---------------------------------------------------------------------------------------------- |
| inch, foot, yard, mile | 0.0254 m, 0.3048 m, 0.9144 m, 1 609.344 m. Areas and volumes are the square and cube of these. |
| nautical mile          | 1 852 m                                                                                        |
| astronomical unit      | 149 597 870 700 m                                                                              |
| pound                  | 0.45359237 kg                                                                                  |
| solar mass             | 1.98841 × 10³⁰ kg                                                                              |
| knot                   | 1 852 m per hour                                                                               |
| mach                   | 343 m/s                                                                                        |
| metric horsepower      | 735.49875 W                                                                                    |
| mechanical horsepower  | 745.69987158227 W                                                                              |
| byte                   | 8 bit. 1 kilobyte = 1 000 byte, and so on.                                                     |

- Watt is preselected for power, byte for data.
- The new units allow extremely large and small conversions, e.g. from picometers to astronomical units. Calculated values from 10¹⁵, or below 0.000001, are shown in scientific notation (`1.5 × 10²¹`). Whatever a player has entered is always shown as entered.

#### 2.1.2 Date

A new quantity `date`.

- Always a complete date with day, month and year, from year 1 to 9999, in the Gregorian calendar. No dates BC.
- It is entered with a date selector, for players as well as in the Creator. Years that are far away must be quick to reach, so the year can also be typed.
- The selector is empty at first, so that it gives no hint. Incomplete dates and dates that do not exist (e.g. 31 February) cannot be logged in, and do not count when answering is closed.
- The closest answer is the one with the fewest days in between. The difference is shown in days, e.g. "12 days too late".
- Displayed as `24 December 2026`. The year is not grouped by thousands.
- The options for units and decimals (2.1.3, 2.1.4) are hidden.
- For rounds from media, `%title%` is only converted if it has the form `YYYY-MM-DD`. Otherwise, the round has no answer.

#### 2.1.3 Selectable units

The creator of a battle decides which units players can choose from.

- A dropdown with checkboxes. At the top are the filters, below them all units of the quantity.
    - "Only answer unit" (default)
    - "Only metric units"
    - "Only imperial units"
    - "All units"
- Choosing a filter ticks its units. Ticking a single unit afterwards turns it into an individual selection, for which no filter is active.
- A filter stays a filter: "only answer unit" follows if the unit of the answer is changed.
- Filters without any units are not offered, e.g. metric and imperial for time and data.
- At least one unit has to be selected, otherwise it is an error in the Creator.
- The unit of the answer does not have to be selected. For example, the answer can be in meters, while players answer in feet.
- **For players**: with a single unit, it is shown as a fixed label. With several units, it is the known dropdown. As today, the usual unit of the quantity is preselected, or the first one if this is not available.
- Changing the quantity resets the selection to "only answer unit".
- Hidden for `number`, `custom` and `date`.
- "Only answer unit" shows the unit of the solution to players. This is intended, and changes number 5 of the "Confirmed details" in SPEC.md: the unit is only kept secret if several can be chosen.

#### 2.1.4 Decimals

- New option "Maximum decimals" from 0 to 10, default: 3. With 0, only whole numbers are possible. Empty means no limit.
- It limits what players can type, no matter which unit they choose. More decimals are not accepted, and a short hint explains why. The same applies to pasted text.
- The answer in the Creator is not limited. If it has more decimals than allowed and there are bonus points for a perfect hit, there is a warning.
- Available for all quantities except `date`, also for `number` and `custom`.

### 2.2 New answer types

What applies to all of them:

- They can be used everywhere the existing ones can: rounds, defaults, rounds from media, and editing several rounds.
- The intro explains them in its automatic rules, like the existing ones.
- For `yesNo` and `multipleChoice`, the app knows who is right. Revealing the solution gives the points and finishes the round right away. The host can still correct points afterwards.

#### 2.2.1 Yes / No (`yesNo`)

- Two large buttons, "Yes" and "No", each with an icon.
- Selecting one does not log it in. This needs the login button, and until then the selection can be changed.

#### 2.2.2 Multiple choice (`multipleChoice`)

- 2 to 8 answers, which are texts. Everyone sees them during the whole round, in the order of the Creator, marked with the letters A to H.
- In the Creator, each answer has a checkbox for being correct. Answers can be added, removed and reordered.

| Mode               | Players select         | A player is right if                                | Required in the Creator    |
| ------------------ | ---------------------- | --------------------------------------------------- | -------------------------- |
| Pick one (default) | exactly 1              | the selected answer is correct                      | at least 1 correct answer  |
| Pick exactly Y     | exactly Y (at least 2) | all Y selected answers are correct                  | at least Y correct answers |
| Pick any amount    | 1 or more              | all correct answers are selected, and no wrong ones | at least 1 correct answer  |

- Players see how many answers they have to select.
- The login button is only active if the number of selected answers is allowed. When answering is closed, an incomplete selection does not count.
- Revealed answers of players are shown above the avatars with their letters. With the solution, the correct answers are highlighted.

#### 2.2.3 Multibuzzer (`multibuzzer`)

For open questions with many correct answers, e.g. "Name U.S. American presidents that were neither Democrat nor Republican".

**Round**

- Works like `buzzer`, but the buzzers always open again for everyone after an answer was judged, no matter if it was correct or wrong. Everyone can buzz as often as they want.
- There are no options for opening again or banning after a wrong answer. The host can still ban players by hand.
- The points are given with every answer (see [3.1](#31-general)).
- The round only ends when the host closes it. This has to be confirmed, but without the warning that nobody gets points.

**List of correct answers** (optional)

- The creator can enter a list of answers, instead of the single answer of other types. An empty list is not a problem.
- The host sees the whole list. Answers that are ticked off are visible for everyone. Players do not see how many are left.
- While someone is answering, clicking an answer in the list ticks it off and judges the answer as correct in one step. The button "Correct" does the same without the list.
- Answers can also be ticked and unticked at any other time, which does not change any points.
- Ticking off all of them does not end the round.
- At the end of the round, everyone sees the whole list, including those that were not found.

#### 2.2.4 Color (`color`)

- The answer is a color with 6 hex digits, e.g. `#1A2B3C`.
- Players get a color selector with a preview, a field for typing the hex code, and the login button. The Creator uses the same selector.
- It starts with a neutral gray, which does not count as an answer until something was changed.
- The distance is the euclidean distance in the RGB color space: `√((A−X)² + (B−Y)² + (C−Z)²)` for the answer (A, B, C) and the solution (X, Y, Z), each from 0 to 255.
- Everything about judging works as for estimations. Answers and solution are shown as a color field with the hex code, and the distance is rounded to 2 decimal places.

## 3. Points

### 3.1 General

- New checkbox in the settings of a game: "Points can be negative", **off** by default.
    - If it is off, points that would fall below 0 are set to 0. This applies to every single deduction, and to corrections by the host.
    - It only affects round points. Battle points never fall below 0.
- **Points change immediately** when an answer is judged, also if the round continues. For login types, this is when the round is finished.
- Ending a round early gives no further points, but points that were already given in this round stay.
- The win condition is still only checked when the host moves on. If someone reaches the target during a `multibuzzer`, the round goes on.
- If a battle is resumed, the interrupted round starts again with the points from before it. Corrections by the host are kept.
- All amounts are whole numbers from 0 to 100.
- At the end of a round, everyone sees who got or lost how many points in it.
- Dots are only used for points if points cannot be negative. If someone has more points than there are dots, a number is shown instead.

### 3.2 Settings per answer type

Per round, can be inherited (see [4](#4-inheritance)).

| Answer type                        | Settings                                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------------------ |
| `buzzer`, `multibuzzer`            | points for a correct answer (default: 1), wrong answer (default: no effect)                |
| `input`, `yesNo`, `multipleChoice` | points for a correct answer (default: 1)                                                   |
| `estimation`, `color`              | strategy, points for the closest answer (default: 1), bonus for a perfect hit (default: 0) |

**Wrong answer**, one of these:

- No effect (default)
- The player loses X points
- All other players get X points each, also those who are banned or disconnected

**Strategies** for `estimation` and `color`

- **Closest** (default): the closest player gets the points. As today, the host decides if several players are equally close or nobody has answered.
- **Ranked**: with X players in the battle, the closest one gets X − 1 points, the second X − 2, and so on. The last one gets 0.
    - Equally close players all get the points of the better place, and the places after them are skipped: 3, 3, 1, 0.
    - X includes disconnected players. Whoever has not answered gets 0.
    - The points are given right away with the solution. The host does not have to decide anything.

**Bonus**: given in addition to the points of the strategy, to everyone who gets it exactly right. For units, a perfect hit is a distance of 0 after the conversion, for dates the same day, and for colors the same hex code. With "closest" and several perfect hits, only those who are confirmed by the host get points and bonus.

### 3.3 Effects on win conditions

Until now, every round gave at most 1 point. Now the maximum depends on the settings of the round and the number of players.

- `bestOf` ends early once nobody can catch up with or tie the leader. This has to consider the maximum of the remaining rounds, and also that the leader could lose points.
- A round can have no upper limit: `multibuzzer`, and `buzzer` if others get points for wrong answers, it opens again, and nobody is banned. As long as such a round is left, `bestOf` does not end early.
- The warning in the Creator for a `firstToReach` value that cannot be reached uses the same maximum, with the maximum number of players. It is not shown if there is a round without an upper limit.

## 4. Inheritance

Points and timer settings can be changed for all rounds of a game in one place.

- Every game gets a new page **"Inheritance"** next to "Settings" and "Defaults". It only applies to this game.
- It has a section for each answer type, with its points and timer settings. In a new game, they have the default values from [1.3](#13-timer-rework) and [3.2](#32-settings-per-answer-type).
- In a round, **points** and **timer** can each be set to "Inherit" or to own values, independent of each other.
    - While inheriting, the round shows the values it gets.
    - Switching to own values starts with the inherited ones.
- Inherited values are looked up when they are needed, and not copied. So a change on the page affects all rounds that inherit.
- The **defaults** have the same choice, and are set to "Inherit" in new games. As before, they are copied into new rounds and do not affect existing ones.
- Changing the answer type of a round sets both to "Inherit" again.
- When editing several rounds, "Inherit" can be set for all of them at once.
- Everything else about a round, e.g. units, decimals and opening the buzzers again, is not inherited.

## 5. File format

- `formatVersion` of the _.battle_ file is raised to **2**, because older versions of the app cannot read the new answer types. They then ask to update the app, instead of reporting a broken file. The _.bpg_ file is also raised to 2, because of negative points.
- Files with version 1 can still be opened, played and resumed, and **play as before**:
    - Estimations allow all units of their quantity (including the new ones), and have no limit for decimals.
    - Points and timer are set to "Inherit", with the default values. Rounds and defaults with `autoStartTimer: true` get their own timer settings instead: start with a buzz, 5 seconds.
    - Rules are shown, and points cannot be negative.
- One difference remains: a timer that is started by the host for login types now has auto-login preselected.

New fields in the _game.json_. The names are a suggestion:

| Field                                   | Content                                                                                                                                                    |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `showRules`                             | for all game types, `true` if missing                                                                                                                      |
| `negativePoints`                        | for all game types, `false` if missing                                                                                                                     |
| `inheritance`                           | for each answer type `points` and `timer`. Default values if missing.                                                                                      |
| `answerType.points`, `answerType.timer` | own values of a round. Missing means "Inherit". Replaces `autoStartTimer`.                                                                                 |
| `answerType.allowedUnits`               | `answerUnit`, `metric`, `imperial`, `all`, or a list of units                                                                                              |
| `answerType.maxDecimals`                | a number, no limit if missing                                                                                                                              |
| `answerType.options`, `answerType.pick` | for `multipleChoice`: the answers, each with its text and whether it is correct, and the mode                                                              |
| `answer`                                | a text or number as before. `YYYY-MM-DD` for dates, `yes` or `no`, `#RRGGBB` for colors, a list of texts for `multibuzzer`. Not used for `multipleChoice`. |

## 6. For all of the above

- Players must not receive anything they are not supposed to know yet: which choices are correct, or the answers of a `multibuzzer` that are not ticked off.
- When changing the answer type in the Creator, the answer is kept if it is valid for the new type, as before.
- Everything that is incomplete is marked as a problem in the Creator, e.g. a multiple choice question with an empty answer or without a correct one.
- All changes in the Creator can be undone and redone.
- The new elements get stable class names for skins, and are documented in [skinning.md](skinning.md).
- Update the documentation: [SPEC.md](../SPEC.md), the files in [docs/spec](spec), and [decisions.md](decisions.md). Especially what is not true anymore: a round gives 1 point, wrong answers cost nothing, there are no time limits, points cannot go below 0, and number 5 of the "Confirmed details".
- Extend the example battle with the new answer types.
- Raise the version of the app once for the pull request.
- Add tests for the changes, and run `npm run check` at the end.

**Suggested order**, as later parts depend on earlier ones: points (3) → timer (1.3) → inheritance (4) → estimation (2.1) → new answer types (2.2) → optional rules and match point (1.1, 1.2).

## 7. Out of scope

- Media as answers or solutions, and new ways of unveiling (see _features5.md_)
- Maps as answers (see _features6.md_)
- Inheritance across several games
- Shuffling the answers of multiple choice questions
