# Game: Simple question-answer

Game type: `simple-question-answer`. Part of the [Battlemaster spec](../../SPEC.md). The JSON structure is described in [file-formats.md](file-formats.md#gamejson-for-simple-question-answer).

The host asks a question and the players answer. Each round is one question with one of these answer types:

| Answer type | How players answer | Who gets the point |
| --- | --- | --- |
| `buzzer` | First to buzz says the answer aloud | The player whose answer the host marks as correct |
| `input` | Everyone types an answer | Everyone whose answer the host marks as correct |
| `estimation` | Everyone enters a number, with a unit if applicable, or a date | The closest player, or everyone according to their rank |
| `yesNo` | Everyone chooses yes or no | Everyone who is right |
| `multipleChoice` | Everyone chooses from up to 8 answers | Everyone who is right |
| `color` | Everyone chooses a color | Like `estimation` |
| `map` | Everyone places a pin on a map | Everyone with a hit, otherwise the closest player |
| `imagePin` | Everyone places a pin on a picture | Like `map` |
| `multibuzzer` | Like `buzzer`, but the round goes on after correct answers | Everyone for each correct answer |
| `tolerance` | First to buzz says a number, which has to be close enough | The first player within the tolerance, which grows step by step |
| `hints` | Like `buzzer`, while one hint after another is shown | The first player who is right, the earlier the more |
| `order` | Everyone sorts 3 to 8 items | Everyone who is completely right, whoever has the most right, or everyone for each right place |
| `nameMany` | Everyone types as many answers as possible | Whoever has the most correct ones, everyone according to their rank, or everyone for each correct one |
| `field` | Everyone writes an answer below each picture or text of a grid | The same as for `nameMany`, for every correct cell |

The answer types can be mixed within a game. `buzzer`, `multibuzzer`, `tolerance` and `hints` are the **buzzer types**, all others are the **login types**: everyone answers at the same time and logs in the answer.

## Round flow

```mermaid
stateDiagram
    [*] --> Answering: round starts, question is shown
    Answering --> Buzzed: first buzz (buzzer only)
    Buzzed --> Answering: wrong and open again, or multibuzzer
    Buzzed --> Finished: correct, or wrong and not open again
    Answering --> Closed: host closes answering, or the timer runs out (login types)
    Closed --> Closed: host reveals the answer of a player
    Closed --> Answering: host reopens answering
    Closed --> Solution: host reveals the solution
    Closed --> Finished: host reveals the solution, and it is clear who gets points
    Solution --> Finished: host confirms who gets points
    Answering --> Finished: host ends the round
    Buzzed --> Finished: host ends the round
    Closed --> Finished: host ends the round
    Finished --> [*]: host moves on
```

1. **Answering**: the whole question is shown to everyone at once: all texts at the top, and all images, videos and audios below, each group in the order it is defined. Buzzers and answer fields are open right away. Videos and audios only start by themselves if they are set to, and images can be hidden at first (see [Media](#media)).
2. **Buzzed**, or **Closed** and **Solution**, depending on the answer type, see below.
3. **Finished**: the solution is shown to everyone, and the points are given. For login types, the answers of all players are shown as well. Everyone sees who got or lost how many points in the round.
4. The host moves on to the next round. If the win condition is met or there are no rounds left, the button finishes the game instead, or starts a [tiebreaker round](../../SPEC.md#ties).

The host can **end the round** at any time until the solution is revealed. This has to be confirmed, with a warning if players have already logged in answers. It reveals everything, and nobody gets any more points. This is also how a `multibuzzer` is closed.

The host decides when to move on. The only thing that can end by itself is answering, see [Timer](#timer).

### Timer
A timer takes 5, 10, 15, 20, 30, 60, 90, 120 or 180 seconds. It can run while someone is answering after buzzing, or while answering is open for login types. Everyone sees it as a number that counts down. The last 5 seconds are ticks that light up one after another, and turn red at the end. The screen of whoever is answering glows, which pulsates with the ticks and also turns red. For login types, this applies to all players as long as the timer is running.

| Setting | Buzzer types | Login types |
| --- | --- | --- |
| Start automatically (`start`) | `manual`: never, `buzz`: with every buzz | `manual`: never, `round`: together with the round, `first`: when the first player has logged in, `last`: when only one player is left to log in |
| Length (`seconds`) | 5 by default | 30 by default |
| Auto-login (`autoLogin`) | | on by default |

- With **auto-login**, the glow pulsates once in red when the timer runs out. One second later, answering is closed as if the host had done it, and the glow fades. Until then, answers can still be changed and logged in. Without it, and for buzzer types, nothing happens at the end.
- The automatic start of login types happens at most once per round, and never replaces a running timer. Only connected players count, so it can also be caused by someone who disconnects. As soon as all of them have logged in, the timer disappears.
- The host can start a timer at any time, with any length and with or without auto-login. The settings of the round are preselected. It replaces a running one, and the host can also stop it.
- It disappears when the answer is judged, answering is closed, or the round ends.
- The Creator warns if the values (`detail`) neither rise nor fall from item to item. Only numbers and dates with the same unit are compared, everything else is ignored.

If the browser of the host closes, the interrupted round is played again from the start of step 1.

## Points
Round points change immediately when an answer after a buzz is judged, and for login types when the round is finished. All amounts are whole numbers from 0 to 100.

| Answer type | Settings |
| --- | --- |
| `buzzer`, `multibuzzer` | Points for a correct answer (1), and what happens after a wrong one: nothing (default), the player loses points, or all other players get points |
| `tolerance` | The same as for `buzzer`, but by default all other players get 1 point after a wrong answer |
| `hints` | Only what happens after a wrong answer, with the same default. A correct one is worth the number of hints that are still hidden, plus one. |
| `input`, `yesNo`, `multipleChoice` | Points for a correct answer (1) |
| `nameMany` | Strategy, and points for a correct answer (1), see [Name as many as you can](#name-as-many-as-you-can) |
| `field` | Strategy, and points for a correct answer (1), see [Board](#board) |
| `estimation`, `color`, `map`, `imagePin` | Strategy, points for the closest answer (1), bonus for being exactly right, or for a hit on a map (0) |

- With the strategy `closest`, the closest player gets the points. The host decides if several are equally close or nobody has answered.
- With `ranked` and X players in the battle, the closest one gets X - 1 points, the second one X - 2, and so on. Equally close players get the points of the better place, and the following places are skipped (3, 3, 1, 0). X includes disconnected players, and whoever has not answered gets nothing. The host does not have to decide anything.
- The bonus is added for everyone who is exactly right and gets points. For units, this is checked after the conversion.

### Inheritance
Points and timer of a round are either its own or inherited from its game, independent of each other. The page "Inheritance" of a game has values for each answer type. The same page has the settings for [media](#media). They are looked up when playing, so changing them affects all rounds that inherit. New rounds inherit both by default.

## Answer types

### Buzzer
- Players buzz by clicking the buzzer or pressing the space bar. Holding the key counts only once.
- The first buzz that reaches the host wins. The buzzer is then locked for everyone, and the player is highlighted for everyone.
- The player who buzzed also gets a clearly visible hint that it's their turn to answer. This is only shown after the host has confirmed the buzz. Until then, the buzzer only shows that it was pressed.
- A running video or audio stops as soon as the buzz is registered, unless an audio is set to play on.
- The player says the answer aloud, and the host marks it as correct or wrong.
- **Correct**: the player gets the point and the round goes to Finished.
- **Wrong**: depends on the options of the round:

| Option | Meaning |
| --- | --- |
| `openAgain: false` | The round goes to Finished. Nobody gets the point. |
| `openAgain: true`, `bannedAfterWrong: true` | Buzzers open again right away, except for players who already answered wrongly in this round. |
| `openAgain: true`, `bannedAfterWrong: false` | Buzzers open again right away for everyone. |

- `bannedAfterWrong` has no effect if `openAgain` is false. The Creator grays it out in this case.
- The [timer](#timer) can start as soon as the host has registered a buzz, also after the buzzers have been opened again.
- A video or audio stopped by a buzz stays stopped until the host starts it again.
- The host can ban any player from buzzing until the end of the round, or allow it again. Everyone can see who is banned. Whoever is answering at that moment can still finish.
- If nobody knows the answer or all players are banned, the host ends the round and nobody gets the point.

### Multibuzzer
For questions with many correct answers. It works like `buzzer`, with these differences:
- After an answer was judged, the buzzers always open again for everyone, no matter if it was correct. Only the host can ban players, by hand.
- The round goes on until the host closes it, which has to be confirmed.
- There is a list of correct answers instead of a single one. At least one is needed, but the list does not have to be complete, and ticking them off is optional. The host sees all of them and can tick them off, players only see those that were ticked off. While someone is answering, ticking one off also judges the answer as correct. At any other time, it does not change any points.
- Ticking off all of them does not end the round. At the end, everyone sees the whole list.

### Tolerance
For questions that nobody knows exactly, e.g. "When was the first email sent?". It works like `buzzer`, with these differences:
- The solution is a number with a [unit](#units), but not a complete date. Guesses always have the unit of the solution, as they are spoken.
- There is a list of 1 to 20 growing **tolerances** (`steps`), by default 0, 1, 2, 3, 5, 10 and 15. Everyone sees the current one in large type, all others, and the time until the next one. The last one stays until the round ends.
- Players can buzz from the beginning. The growth starts when the host clicks (`start: manual`, default), or with the round.
- The next step comes after some seconds (`stepSeconds`, 1 to 60, 5 by default), or only when the host clicks. This is a setting of the round, or inherited like points and timer. The host can switch between both during the round, and go on early, which also starts the growth.
- A buzz stops the time. After a wrong answer, the time of the current step starts from the beginning. Videos and audios have no influence on it.
- The tolerance at the moment when the host receives the buzz counts.
- The host types what the player has said. The button already says whether it is correct, and a click or Enter confirms it. The app decides: the border of the tolerance still counts, and the first player within it gets the points. Without a useful number, the host marks the answer as wrong.
- During the round, only the host sees the guesses. With the solution, everyone sees them, and how far each one was off.
- The host sees the solution and what is accepted at the moment from the beginning, e.g. "1968 to 1974".

| `buzzAgain` | After a wrong answer |
| --- | --- |
| `now` | Buzzers open again right away for everyone. |
| `nextStep` | The player has to wait for the next step. After the last one, this means not anymore. |
| `never` | The player is out for this round (default). |
| `endRound` | The round goes to Finished. Nobody gets the points for a correct answer. |

This setting also exists for [hints](#hints). The Creator can suggest the steps: 0, 1, 2, 3, 5, 10 and 15 percent of the solution, rounded to simple numbers, and to whole ones if the solution is whole and enough steps are left. This is not offered for years.

### Hints
Something is searched, e.g. a game, a character or a film, and the hints get easier and easier. It works like `buzzer`, with these differences:
- There are 2 to 20 hints (`hints`), 10 in new rounds. Each has a text, a picture, or both. The first one is hidden until the host shows it, and nobody can buzz before.
- The next hint comes after some seconds (`stepSeconds`, 10 by default), or only when the host clicks. Everything about these steps is the same as for a [tolerance](#tolerance), also what happens after a wrong answer (`buzzAgain`, by default `nextStep`). The first hint and the time for the next one only start when the host wants it (`start`: `manual`), or together with the round (`round`).
- **Points**: the number of hints that are still hidden, plus one. With 10 hints, the first one gives 10 points and the last one 1. Everyone sees how many points are possible at the moment, and when the next hint comes: players directly above the buzzer, the host on the right side.
- Hints stay visible. With the solution, the ones that were not needed are shown as well, but grayed out.
- The host sees all hints from the beginning, with the next one highlighted.

### Put in order
Everyone sorts 3 to 8 items, each with a text, a picture, or both. Labels can say what the first and the last place mean, e.g. "oldest" and "newest".
- All players start with the same mixed order, which is never the solution. It is calculated from the contents of the items, so it also stays the same after reconnecting. Each item has a letter for its position in this order.
- The start order **counts as an answer**. Whoever does nothing has answered with it when answering is closed, also without a connection.
- As soon as answering is closed, a **table** replaces the items and the answers above the avatars. Each row is a place, and each player has a column. With more than 6 players, it only shows the avatar. Below it is the list of letters.
    1. The host reveals the players, one by one or all at once.
    2. Then the host reveals the places one by one, in any order, or all at once. Solution, item and its value (`detail`) are empty until then, and the letters of all players are marked as right or wrong.
    3. The last place finishes the round and gives the points. The app knows who is right, so the host does not have to confirm anything.
- Answering cannot be reopened anymore after the first place was revealed.

Whoever has no item in the right place gets nothing, no matter how points are given (`strategy`):

| `strategy` | Points |
| --- | --- |
| `all` (default) | For everyone who has all items in the right place |
| `most` | For whoever has the most items in the right place. Several players with the same number all get them. |
| `each` | For every item in the right place |

In the Creator, items are entered in the correct order. Two identical items are an error, as nobody could know which one belongs where.

### Name as many as you can
"All countries that start with K."

- **Timer**: answering is locked until the host has explained the question and starts the timer (`host`, default, 60 seconds). It can also start with the round (`round`). At its end, answering is closed, and whatever is in the list counts, so there is no login button. Without a timer (`none`), players log in.
- **Playing**: players type an answer and press Enter. It appears in their own list, where it can be removed again. An answer that they already have is refused. There are at most 100 per player. Everyone sees how many answers each player has, but not what they are, or whether they are right. Only the host sees all lists.
- **Comparing**: upper and lower case, accents, spaces, hyphens and punctuation do not matter. Typing errors are not recognized.
- **Closed**: the host sees everything that is not in the list, each text only once. It can be assigned to an entry, accepted as an additional correct answer, or rejected. Without a decision, it is wrong at the end. A click copies the text, e.g. to look it up. All decisions can be changed until the solution is revealed. The host reveals the players one by one, or all at once, before or after deciding. As long as a text is not decided, it is neither right nor wrong for the players either. Two answers for the same entry only count once.
- **Solution**: the whole list, and who has found which entry. If the list is not complete, it is called "Examples".

| `strategy` | Points |
| --- | --- |
| `most` (default) | For whoever has the most correct answers. Several players with the same number all get them. |
| `ranked` | The same as for an estimation: with 4 players, 3, 2, 1 and 0 |
| `each` | For every correct answer |
| `risky` | For every correct answer, but nothing with a single wrong one. The host has to judge all unknown answers before the solution. |
| `full` | For every correct answer, minus 1 for every wrong one, but never less than 0 in a round |

Nobody gets points without a correct answer. When answering is closed, the text that is still in the field also counts, except for `risky` and `full`, where an unfinished word would cost points.

### Board
In files and in the code, it is called `field`.

"Whose logo is that?" A grid of 2 to 30 cells in 2 to 8 columns, each with a text, a picture, or both, and a field for the answer. The last row is centered if it is not full.

- **Timer**: the same as for [Name as many as you can](#name-as-many-as-you-can), with 120 seconds. Until it starts, the cells are covered.
- **Playing**: a click on a cell makes it large, only for this player. Tab and Shift+Tab go to the next and previous answer, in the grid as well as in large, and from the last one to the first one and back. Enter also goes to the next one, and Escape back to the grid. Everyone sees how many cells each player has filled, but not with what. Empty ones are not wrong, just not answered.
- **Closed**: the host opens one cell after another with a click or "Next". It is large for everyone, at first without anything else. "Reveal answers" shows what all players have written, and "Reveal solution" the solution, its media, and which answers are right. All cells that are left can also be revealed at once. Going back shows the grid, where the revealed cells have their solution, and for players a green or red outline for their own answer. A cell without an answer also gets a red one. A click opens one of them again.
- **Judging**: texts are compared as for "Name as many as you can". The host sees all answers from the beginning, and can correct each of them until the end. This applies to everyone who has written the same in this cell.
- When all cells are revealed, the host finishes the round, which gives the points. Answering cannot be opened again as soon as a cell is revealed.

The points are the same as for "Name as many as you can", with `most` (default), `ranked` and `each`. Wrong answers have no consequence.

**Creator**: "Add pictures" creates a cell for each file, with its name as the solution. "Paste texts" creates one for each line, like `France | Paris`. Both replace cells that are completely empty. The preview shows the grid, with a warning if the cells get too small.

### Input
- Players type an answer (up to 200 characters) and log it in with a button or Enter. A logged in answer cannot be changed.
- Everyone sees which players have logged in an answer (their avatars glow, and a covered answer appears above them), but not what they wrote. Only the host sees the answers, already while they are being typed.
- As long as answering is open, the host can **free** the answer of one or all players. They keep their text and can change it.
- The host closes answering at any time. If all connected players have answered, the host gets a hint, but answering does not close by itself. Whatever has been typed until then is logged in automatically.
- If answering was closed by accident, the host can **reopen** it in the edit menu until the solution is revealed. Everyone keeps their text, but has to log in again. Answers that were already revealed are hidden again, which has to be confirmed. The timer and stopped clips do not start again.
- **Closed**: the host reveals the answers one by one, in any order. Everyone then sees them above the avatars.
- **Solution**: the host reveals the solution at any time, which also reveals all remaining answers. The app suggests a point for each answer that is the same as the solution, ignoring upper and lower case as well as surrounding and repeated spaces. The host can change this for every player, also for those without an answer, and then confirms. Players do not see the suggestion.

### Estimation
- Players enter a number and, depending on the unit type, choose a unit. For `date`, they choose a complete date instead. Everything else works the same as for `input`. Text that is not a finished number does not count.
- **Solution**: if it is clear who gets [points](#points), the round goes to Finished right away. The host only decides with the strategy `closest`, if several players are equally close (all of them are suggested) or if nobody has answered.
- Together with the solution, everyone sees how far each answer is off, in the unit of the solution. The host sees this from the beginning. Calculated values are rounded to 2 decimal places, or to 2 significant digits if they would otherwise be shown as zero. From 10¹⁵ and below 0.000001, they are written with an exponent. Dates are off by a number of days.
- Every answer is shown as entered by the player. If its unit differs from the unit of the solution, the converted value is shown as well.
- Distances are compared in the base unit of the unit type (for temperature in Kelvin). Two distances count as equal if they differ by less than a billionth of the larger one, so that rounding errors of the conversion do not decide the round.

### Yes / No
Players choose one of two buttons and then log it in. The app knows who is right, so revealing the solution finishes the round.

### Multiple choice
- 2 to 8 texts, which everyone sees during the whole round below the question. They have the order of the Creator, and the letters A to H.

| `pick` | Players choose | They are right if |
| --- | --- | --- |
| `one` | exactly 1 | it is correct. There can be several correct answers. |
| `exactly` | exactly `pickCount` | all of them are correct. There have to be at least as many correct answers. |
| `any` | 1 or more | they have chosen all correct answers and nothing else |

- An incomplete choice cannot be logged in, and does not count when answering is closed.
- Revealing the solution finishes the round. The answers of players are shown as letters.

### Color
- Players choose a color with 6 hex digits, by hue, saturation and brightness, or by typing the code. It starts with a neutral gray, which only counts after something was changed.
- The distance is the euclidean distance in the RGB color space, with values from 0 to 255. Everything else works like `estimation`.
- Answers and solution are shown on a background with their color. The text is black or white, whichever has the higher contrast (WCAG).

### Map
- Players place one pin by clicking on the map, and log it in. Until then, another click or dragging moves it, also the arrow keys (with Shift in larger steps). A pin that was placed counts when answering is closed.
- The solution is a **point**, a **circle** (point with a radius), or an **area** with one or several outlines. Everything inside of a circle or area is a **hit**, a single point cannot be hit.
- The distance is 0 for a hit, otherwise the shortest one to the point, or to the border of the circle or area. It is always the real distance on the globe, a sphere with a radius of 6 371 km. As Mercator stretches everything far from the equator, a pin that looks closer on the flat map is not necessarily closer. The rules in the intro mention this.
- With the strategy `closest`, everyone with a hit gets the points. If nobody has one, the closest player does. The host only decides if nobody has answered, or several players without a hit are equally close. With `ranked`, all hits share the first place.
- **Closed**: the host reveals pins one by one, in the color of the avatar and with the name. The map of a player only moves if a revealed pin is not visible.
- **Solution**: everyone sees the solution, all pins, the shortest way from each pin to the solution, and the distances above the avatars. The map moves so that all of this is visible, and everyone can move it from now on.
- The host sees the solution and all pins from the beginning. Those that are not logged in are faded.

| Setting | Values |
| --- | --- |
| Shape | flat (Mercator, default) or globe |
| Section | a region (default: world), an own section, a single country, or a grouping of several ones. Pins are only possible inside. |
| Borders | none, countries (default), or also their states |
| Look | `basic` (default): land and water, `physical`: heights, rivers and lakes |
| Players can move the map | On by default. A globe can always be turned, as half of it would be unreachable otherwise. |

- The section always fits completely into the space between question, players and answer panel. Everyone moves their own map, but nobody can leave the section. Only the flat world map has no end to the sides: the world repeats there, with all pins and the solution, and pins can be placed in every repetition. "Reset view" shows the whole section again. It is next to the button for logging in, or for the host above the players.
- Regions are rectangles that overlap. Countries are exact: everything around them is faded, and pins are not possible there.
- **Mainland only** leaves out all parts of a country that are more than 3° away from its largest part, e.g. Alaska, Hawaii or the Canaries. Close islands stay.
- **Dots** mark parts of a solution that would be smaller than 12 pixels. They always have the same size, and disappear as soon as the area is large enough. Parts that are close together share one. A dot is only a mark, and does not make the area larger for judging.
- There are no names on the map, as they would give away answers. Borders are mostly those of Natural Earth, which show who actually controls an area. Crimea belongs to Ukraine, and tiny areas belong to the country around them: Baikonur, Guantanamo Bay, and the British bases and the buffer zone on Cyprus.
- Everything the map needs is part of the app, and loaded before a player can get ready. Maps need WebGL 2.

### Pin on an image
The same as a [map](#map), but with any picture, e.g. a photo, a floor plan or a historical map.

- **Playing**: the picture is behind everything else, and as large as possible between the question, the players and the answer panel. When it is enlarged, it uses the whole screen. For the host, the question is next to it. Everyone enlarges it with the mouse wheel up to 8 times and moves it by dragging, only for themselves. "Reset view" shows all of it again. A click places the pin, and it can be dragged or moved with the arrow keys (with Shift in larger steps).
- **Distance**: in percent of the longer side of the picture, to the edge of a circle or area. 0 is a hit.
- **Solution**: everyone sees the whole picture with the solution, all pins, and a line from each pin to the solution. If there is a solution picture, it appears on top of the other one. It can be transparent, e.g. with an outline, or a complete picture. Everyone can switch between both.
- For a question that is just right or wrong, the points for the closest are set to 0 and the hit bonus to 1. This also works for maps.

## Units

Base units are bold.

| `unitType` | Metric | Imperial | Neither |
| --- | --- | --- | --- |
| `length` | picometer, nanometer, millimeter, centimeter, **meter**, kilometer | inch, foot, yard, mile | nauticalMile, astronomicalUnit, lightyear |
| `time` | | | nanosecond, millisecond, **second**, minute, hour, day, week, year |
| `weight` | nanogram, microgram, milligram, gram, **kilogram**, tonne | pound | solarMass |
| `temperature` | celsius, **kelvin** | fahrenheit | |
| `area` | squareNanometer, squareMillimeter, squareCentimeter, **squareMeter**, hectare, squareKilometer | squareInch, squareFoot, squareYard, squareMile | |
| `volume` | milliliter, **liter**, cubicMeter | cubicInch, cubicFoot, cubicYard | |
| `speed` | **meterPerSecond**, kilometerPerHour, kilometerPerSecond | milePerHour | knot, mach |
| `power` | nanowatt, microwatt, milliwatt, **watt**, kilowatt, megawatt, gigawatt, terawatt, metricHorsepower | mechanicalHorsepower | |
| `data` | | | bit, **byte**, kilobyte, megabyte, gigabyte, terabyte, petabyte, exabyte |

Without units: `number` is just a number, `custom` has one freely chosen label (e.g. "Goals", "Jumps" or "People"), `date` is a day from year 1 to 9999 in the Gregorian calendar, and `year` is a whole number that is written without grouping, negative for years before Christ.

- For `number`, `custom` and `year`, there is no dropdown. The custom label is shown behind the input field, and looks like a dropdown without a choice.
- For all others, `allowedUnits` decides which units players can choose from: only the unit of the answer (default for new rounds), all metric, all imperial, all units, or a list. A single one is shown as a fixed label, several in a dropdown. The dropdown shows the short form of the chosen unit, and the full names in its list. The base unit is preselected, for temperature it is celsius. If it is not allowed, the first one is. The unit of the solution is only hinted at if it is the only one.
- The Creator chooses the unit of the solution from the same list.
- Factors that are not obvious: 1 year = 365.25 days, 1 lightyear = 9 460 730 472 580 800 m, 1 mph = 0.44704 m/s, 1 astronomical unit = 149 597 870 700 m, 1 solar mass = 1.98841 × 10³⁰ kg, Mach 1 = 343 m/s, 1 PS = 735.49875 W, 1 hp = 745.69987158227 W, 1 kilobyte = 1000 bytes.

### Number fields
This applies to players and to the Creator.
- Thousands are separated by spaces automatically while typing: `1 234 567.89`. The cursor stays in the right place.
- The decimal separator is a dot. A typed comma is not accepted, and a short hint points to the dot.
- Negative numbers are allowed.
- The number of decimals can be limited with `maxDecimals` (2 in new rounds), for players as well as for the solution. More are not accepted, and a short hint explains why. If the limit is lowered below the decimals of an existing solution, this is an error in the Creator.
- Pasted text is accepted if it is a valid number after removing spaces, otherwise it is ignored.
- Numbers are displayed the same way everywhere in the app. Only years have no spaces.

## Media

| Setting | Image | Image with effects | Video | Audio |
| --- | --- | --- | --- | --- |
| Start automatically (`autoStart`) | | off | off | off |
| Hidden before the start (`coverBefore`) | off | off | on | |
| Hidden while stopped (`coverStopped`) | | on | on | |
| Hidden after a buzz (`coverOnBuzz`) | off | | | |
| Stop when someone buzzes (`stopOnBuzz`) | | always | always | on |

- The table shows the standard values. Each file has its own settings, or inherits those of its kind from the page "Inheritance" of the game.
- **Start automatically**: together with the round. Only the first file with this setting starts, as only one can play at a time. The Creator warns if there are several.
- **Hidden**: players see a black area of the same size. The host still sees everything, with the note "Hidden for players", and can hide and show each image or video with a right click. Images that can be hidden also have a button for it.
- "Hidden while stopped" applies to every stop, and to the end of a video, but not to an image whose effects are over. Otherwise, the current frame stays visible.
- As soon as the solution is revealed, everything is visible, and stays visible while stopped.

### Effects for images
An image can be distorted and get clearer over time, e.g. for "Who is this?". Effects are either set for a single image, or for all images of the game that do not have their own. An image can also have no effects although the game has some.

| Effect | What it does | 100 % means | Option |
| --- | --- | --- | --- |
| `pixelate` | Blocks of a single color, which get smaller | 4 blocks in a row | `blocks`: `whole` (always fit into the image, in steps), `smooth` (shrink continuously, cut off at the edges) |
| `desaturate` | Black and white, until the colors come back | no color | |
| `blur` | Gets sharper | only areas of color | |
| `blend` | A layer with a color, which gets more and more transparent | the layer is opaque | `mode`: how it is blended with the image, `color` |
| `puzzle` | Pieces are uncovered one after another, in random order | everything is covered | `shape`: `jigsaw`, `square`, `triangle`, `hexagon`. `pieces`: `tiny`, `small`, `medium`, `large`. `outline`: whether borders between covered pieces are visible |
| `flashlight` | Only a circle is visible, which wanders around and grows | 1/9 of the width | `path`: `random`, `lorenz`, `roessler`. `speed`: `slow`, `medium`, `fast` |
| `deform` | Bends the image | barely recognizable | `shape`: `spiral`, `zigzag` (both directions), `zigzagHorizontal`, `zigzagVertical`, `wobble`, `fisheye`, `pinch` (the opposite) |
| `move` | Turns slower and slower and stops upright, or swings to both sides less and less far | one turn per second, or 45° to each side | `motion`: `rotateRight`, `rotateLeft`, `wiggle` |
| `shredder` | Strips move to their place. Whatever leaves on one side comes back on the other one | up to 88 % of the height or width | `direction`: `vertical`, `horizontal`. `strips`: 8, 16, 32, 48, 64 |

- Every effect has an **offset**, a **length** (both in seconds) and a **strength**. From the beginning until the offset, it has its full strength. Then it decreases, and is gone after its length. New effects last 30 seconds.
- The **curve** decides when it gets clearer: evenly (0), mostly at the beginning (up to 100, "early"), or mostly at the end (down to -100, "late"). The strength is `(remaining time) ^ (4 ^ (curve / 100))`. The standard value is 30, and -15 for `pixelate`. Combined effects should be rather early, as they are hard until shortly before the end otherwise, and then easy at once. The middle of the slider is marked, as the strength decreases linearly there. The timeline of the preview shows all curves.
- Some things do not feel even although their strength is. The blocks of `pixelate`, the radius of `blur` and the circle of `flashlight` therefore change by the same factor every second with a curve of 0, e.g. 4, 13, 40, 126 and 400 blocks. After 400 blocks, the original follows, which is hardly visible. The blocks are never translucent, as it would shine through. `deform` has a weaker version of this.
- The blend modes are those of common image editors: `normal`, `darken`, `multiply`, `colorBurn`, `linearBurn`, `darkerColor`, `lighten`, `screen`, `colorDodge`, `linearDodge`, `lighterColor`, `overlay`, `softLight`, `hardLight`, `vividLight`, `linearLight`, `pinLight`, `hardMix`, `difference`, `exclusion`, `negation`, `subtract`, `divide`, `hue`, `saturation`, `color` and `luminosity`. Some of them do nothing with certain colors, e.g. `overlay` with a medium gray.
- `lorenz` and `roessler` are paths of chaotic systems, a butterfly and a spiral. They never repeat, and every image has its own part of them.
- They are applied in the order of the list, each one to the result of the one before. The same effect can be used several times.
- The host plays, stops and restarts it like a video. It ends by itself after the last effect, and the original image is shown.
- It stops with a buzz, and when answering is closed, as it would otherwise get clearer while the answers are being revealed.
- After the solution was revealed, the host can let the remaining effects run out within 1.5 seconds.
- **Random** things depend on a number that is calculated from the name of the file, or saved after "Change random order" in the Creator. So everyone sees the same as in the preview.
- An animated GIF does not move until its effects are over. The Creator warns about that.
- A browser without WebGL 2 cannot show effects. Players then see a message instead of the image or video until the solution, as the original would be an unfair advantage. They are warned before they get ready, and already in the main menu.

### Effects for videos
Videos can have the same effects, with the same editor and preview. They are set for a single video, or for all videos of the game that do not have their own, separately from those for images.

- They follow the position of the video. They stop if it stops, and start again if it does. If the video has to load for someone, they wait as well. After the last effect, the video plays on normally.
- All other settings are those of a normal video, and the sound is not changed.
- After the solution was revealed, the host can remove them. They run out within 1.5 seconds, while the video plays on at its normal speed or stays stopped. Afterwards, they do not come back in this round.
- If they take longer than the video, the preview says so, as their end is never seen then.

### Video and audio
Only the host controls video and audio, always for everyone at once: play, stop and restart. Players have no controls. Everyone can change their own volume directly at the video or audio, which is the same value as in the settings.

- **Play** starts from the current position, **stop** halts and keeps the position, **restart** plays from the beginning.
- A clip that has ended stays at its end, and "play" starts it from the beginning.
- After the solution was revealed, the host can go to any position by dragging the progress bar, or with the arrow keys (1 second, with Shift 5). Everyone else follows.
- The host sees which part of the clip is reached, and a preview of the video even if it is stopped.
- Everyone can enlarge a picture or video with a click, only for themselves. Another click or Escape makes it small again, and so does the solution. For players, the buzzer or answer field stays visible below it, for the host the right side. Everything behind it is darkened, but not for the host.
- An audio is shown as bars that move with the sound, and a progress bar. The bars do not depend on the volume of the user.
- Only one clip can play at a time, including images with effects. Starting another one stops the current one.
- When the solution is revealed, a running clip continues, unless one of the [answer](#media-of-the-answer) starts. It stops when the host moves on to the next round.

### Media of the answer
The solution can contain any number of images, videos and audios, in addition to the normal answer. The answer itself is still needed, as the host has to know what is correct.

- They appear for everyone as soon as the solution is revealed. Before that, only the host knows about them.
- They take the main space, and the media of the question move into a small strip on the left. For players, it is in the empty column next to the question. In portrait format, the strip is below. Everything can still be enlarged. In rounds with a map, the map keeps its space, and they are at the top of the narrow column with the media of the question.
- Videos and audios can **start with the solution** (`autoStart`, off by default), which stops whatever is still playing. Only the first file with this setting starts, and the Creator warns if there are several.
- The host controls them like all others, and can go to any position from the beginning.
- They have no effects and are never hidden.

## Views
The question is at the top. Host and players are arranged as described in [SPEC.md](../../SPEC.md#in-game). Points are shown as dots if the game is won by `firstToReach` with up to 8 points, otherwise as a number.

**Players see**
- the question,
- between the players the buzzer, or the answer field with the button for logging in the answer,
- who has buzzed or logged in an answer,
- a glow at the borders of the screen if it is their turn to answer,
- the options of a multiple choice question, or the answers of a multibuzzer that were found,
- the answers and the solution as soon as they are revealed.

The `answerHint` is never shown to players.

**The host sees**
- the question, with controls for video and audio,
- the solution and the hint, if it exists, during the whole round, with small previews of the media of the answer,
- no buzzer or answer field, but the answers above the avatars of the players,
- the buttons fitting the current step: timer, correct / wrong, close answering, reveal, confirm, next round / finish game,
- the buttons for ending the round and for editing (points, bans, freeing answers, reopening),
- a menu when right-clicking a player: points, and banning for buzzer types, or freeing and revealing the answer and giving the point for login types.

## Editor
The Creator shows these fields for a round, in this order:
- **Short name** (optional): next to the number of the round in the title. Only used in the list of rounds in the Creator.
- **Question**: one text, and below any number of images, videos and audios. At least one of them is needed. Media files are chosen from disk or dropped on the question, copied into the battle, and can be previewed, replaced, reordered and removed. Below each of them are its [settings](#media). Their type is recognized by the file ending.
- **Answer**: first the answer type, as everything else depends on it. Then the answer, together with everything that belongs to the type: what happens after a wrong answer (`buzzer`), the quantity, the units and the decimals of an estimation, the steps of a tolerance, the hints, or the options of a multiple choice question, which are reordered by dragging their letter. Hints are reordered in the same way, and each can have a picture, which is chosen or dropped next to its text. The defaults of a game cannot contain pictures. A map has [its own editor](#map-editor). When switching the answer type, the answer is kept if it is valid for the new type. The answer hint (optional) is only shown to the host.
- **Shown with the solution** (optional): any number of [media of the answer](#media-of-the-answer), below the answer. They are edited like those of the question.
- **Fine-tuning**: points and timer, and the time until the next step of a tolerance or hint. A summary shows what is inherited, and the fields only appear for own values.

Fields that have no effect because of another one are grayed out, e.g. the points for a wrong answer if it has no effect. Fields that make no sense for the answer type are hidden.

Having only one text is a limitation of the Creator, not of the file format. Files that contain a question with several texts can be played, but the Creator refuses to open them.

The **defaults** of the game contain a text for the question, the answer, the answer hint, and the answer type including its options. In a new game, the default is `buzzer` with `openAgain` and `bannedAfterWrong` switched on, points and timer are inherited, and the rest is empty.

### Map editor
The settings of the map are above a preview, which can always be moved. "Use visible section" next to the dropdown turns what is visible into an own section. 
- **Countries** are searched by typing. Abbreviations, codes and other names also work, e.g. "UK" or "Holland".
- A **country grouping** contains any countries. Common ones like Benelux fill the list, which can still be changed. The battle only contains the countries, not the name of the grouping.
- "Mainland only" is only shown if it makes a difference.

There are several ways to set the solution:
- **Click on the map**: a point, countries or states (several become one area, another click removes one), or the corners of a shape. A drawn shape is closed at its first corner. Afterwards, corners can be dragged, removed with a click, and added by clicking next to the shape. Edges must not cross each other.
- **Coordinates**, as copied from other maps: decimal, or with degrees, minutes and seconds.
- **Search**: countries, states and natural regions are found while typing, without the internet. A button searches in OpenStreetMap. Results are shown on the map when pointing at them, and can be used as a point or, if there is an outline, as an area.
- The **radius** turns a point into a circle. The **name** is optional and shown with the solution, instead of the coordinates.

An area or circle that is smaller than 10 pixels even in the closest view of the players gets a warning, as nobody could hit it on purpose. "Use as a point" turns it into a point with the same name. For such search results, "Point" is highlighted instead of "Area".

The outline is copied into the battle, so the solution never changes afterwards. Rounds from media start without a solution, as the rules of OpenStreetMap forbid automatic searches.

A solution outside of the section is an error. Warnings are shown for a tiny target on a map that cannot be moved, and for a bonus if the solution cannot be hit.

### Picture editor
Both pictures are chosen or dropped above a preview, where the solution is marked:

- **Point**: a click, optionally with a radius in percent of the longer side.
- **Shapes**: corner by corner, closed at the first one. There can be several, and hitting one is enough. Corners are dragged, removed with a click, and added by clicking on an edge. Edges must not cross each other.
- Warnings are shown for a solution that is smaller than 12 pixels even at the largest zoom (with a button for using it as a point), for a replaced picture, as the solution stays at the same position, and for a solution picture with other proportions, as it is stretched.

### Rounds from media
The defaults have a button for creating one round for each of the chosen media files. A popup shows the short name and all defaults, which can be changed for these rounds.
- `%title%` is replaced with the name of the file without its ending, in all text fields. The short name is prefilled with it.
- The answer is converted to what the answer type needs, e.g. a number or a date (`2026-12-24`). If this is not possible, the round is created without an answer.
- The rounds are sorted by file name and added behind the regular rounds. Files that cannot be used are skipped and listed afterwards. With "Pin on an image", a chosen picture becomes the one to place pins on, and is not added to the question.

### Editing several rounds
If several rounds are selected, the same fields are shown for all of them (see [SPEC.md](../../SPEC.md)).
- If the answer types are different, their options and the fine-tuning are hidden until a type is chosen for all rounds. If only some of them are estimations, the answer cannot be edited until then either.
- Media files that are the same in all rounds can be replaced, reordered and removed for all of them. Otherwise, they stay as they are, and files can only be added.
