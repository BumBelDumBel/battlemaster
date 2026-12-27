# Game: Simple question-answer

Game type: `simple-question-answer`. Part of the [Battlemaster spec](../../SPEC.md). The JSON structure is described in [file-formats.md](file-formats.md#gamejson-for-simple-question-answer).

The host asks a question and the players answer. Each round is one question with one of three answer types:

| Answer type | How players answer | Who gets the point |
| --- | --- | --- |
| `buzzer` | First to buzz says the answer aloud | The player whose answer the host marks as correct |
| `input` | Everyone types an answer | Everyone whose answer the host marks as correct |
| `estimation` | Everyone enters a number, with a unit if applicable | The closest player, or all equally close players |

A round gives 1 round point. Wrong answers cost nothing. The answer types can be mixed within a game.

## Round flow

```mermaid
stateDiagram
    [*] --> Answering: round starts, question is shown
    Answering --> Buzzed: first buzz (buzzer only)
    Buzzed --> Answering: wrong, question is open again
    Buzzed --> Finished: correct, or wrong and not open again
    Answering --> Closed: host closes answering (input, estimation)
    Closed --> Closed: host reveals the answer of a player
    Closed --> Solution: host reveals the solution
    Closed --> Finished: host reveals the solution, and one estimation is the closest
    Solution --> Finished: host confirms who gets points
    Answering --> Finished: host ends the round
    Buzzed --> Finished: host ends the round
    Closed --> Finished: host ends the round
    Finished --> [*]: host moves on
```

1. **Answering**: the whole question is shown to everyone at once: all texts at the top, and all images, videos and audios below, each group in the order it is defined. Buzzers and answer fields are open right away. Videos and audios do not start by themselves (see [Video and audio](#video-and-audio)).
2. **Buzzed**, or **Closed** and **Solution**, depending on the answer type, see below.
3. **Finished**: the solution is shown to everyone, and the points are given. For `input` and `estimation`, the answers of all players are shown as well.
4. The host moves on to the next round. If the win condition is met or there are no rounds left, the button finishes the game instead, or starts a [tiebreaker round](../../SPEC.md#ties).

The host can **end the round** at any time until the solution is revealed. This has to be confirmed, with a warning if players have already logged in answers. It reveals everything, and nobody gets a point.

There are no time limits. The host decides when to move on.

### Timer
The host can start a timer of 5 seconds while someone is answering after buzzing, or while answering is open for `input` and `estimation`. Everyone sees it as 5 ticks that light up one after another, and the glow of whoever is answering pulsates with it. Both turn red at the end. The host can restart it at any time. For `buzzer`, it can also start by itself with every buzz, see [autoStartTimer](#buzzer). Nothing happens when it runs out. It disappears when the answer is judged, answering is closed, or the round ends.

If the browser of the host closes, the interrupted round is played again from the start of step 1.

## Answer types

### Buzzer
- Players buzz by clicking the buzzer or pressing the space bar. Holding the key counts only once.
- The first buzz that reaches the host wins. The buzzer is then locked for everyone, and the player is highlighted for everyone.
- The player who buzzed also gets a clearly visible hint that it's their turn to answer. This is only shown after the host has confirmed the buzz. Until then, the buzzer only shows that it was pressed.
- A running video or audio stops as soon as the buzz is registered.
- The player says the answer aloud, and the host marks it as correct or wrong.
- **Correct**: the player gets the point and the round goes to Finished.
- **Wrong**: depends on the options of the round:

| Option | Meaning |
| --- | --- |
| `openAgain: false` | The round goes to Finished. Nobody gets the point. |
| `openAgain: true`, `bannedAfterWrong: true` | Buzzers open again right away, except for players who already answered wrongly in this round. |
| `openAgain: true`, `bannedAfterWrong: false` | Buzzers open again right away for everyone. |

- `bannedAfterWrong` has no effect if `openAgain` is false. The Creator hides it in this case.
- With `autoStartTimer: true`, the [timer](#timer) starts as soon as the host has registered a buzz, also after the buzzers have been opened again. It is off by default.
- A video or audio stopped by a buzz stays stopped until the host starts it again.
- The host can ban any player from buzzing until the end of the round, or allow it again. Everyone can see who is banned. Whoever is answering at that moment can still finish.
- If nobody knows the answer or all players are banned, the host ends the round and nobody gets the point.

### Input
- Players type an answer (up to 200 characters) and log it in with a button or Enter. A logged in answer cannot be changed.
- Everyone sees which players have logged in an answer (their avatars glow, and a covered answer appears above them), but not what they wrote. Only the host sees the answers, already while they are being typed.
- As long as answering is open, the host can **free** the answer of one or all players. They keep their text and can change it.
- The host closes answering at any time. If all connected players have answered, the host gets a hint, but answering does not close by itself. Whatever has been typed until then is logged in automatically.
- **Closed**: the host reveals the answers one by one, in any order. Everyone then sees them above the avatars.
- **Solution**: the host reveals the solution at any time, which also reveals all remaining answers. The app suggests a point for each answer that is the same as the solution, ignoring upper and lower case as well as surrounding and repeated spaces. The host can change this for every player, also for those without an answer, and then confirms. Players do not see the suggestion.

### Estimation
- Players enter a number and, depending on the unit type, choose a unit. Everything else works the same as for `input`. Text that is not a finished number does not count.
- **Solution**: the closest player gets the point right away, and the round goes to Finished. The host only decides if several players are equally close (all of them are suggested) or if nobody has answered.
- Together with the solution, everyone sees how far each answer is off, in the unit of the solution. The host sees this from the beginning. Calculated values are rounded to 2 decimal places, or to 2 significant digits if they would otherwise be shown as zero.
- Every answer is shown as entered by the player. If its unit differs from the unit of the solution, the converted value is shown as well.
- Distances are compared in the base unit of the unit type (for temperature in Kelvin). Two distances count as equal if they differ by less than a billionth of the larger one, so that rounding errors of the conversion do not decide the round.

## Units

| `unitType` | Units, base unit in bold |
| --- | --- |
| `number` | none, just a number |
| `custom` | one freely chosen label, e.g. "Goals", "Jumps" or "People" |
| `length` | millimeter, centimeter, **meter**, kilometer, lightyear |
| `time` | millisecond, **second**, minute, hour, day, week, year |
| `weight` | milligram, gram, **kilogram**, tonne |
| `temperature` | celsius, fahrenheit, **kelvin** |
| `area` | squareCentimeter, **squareMeter**, hectare, squareKilometer |
| `volume` | milliliter, **liter**, cubicMeter |
| `speed` | **meterPerSecond**, kilometerPerHour, milePerHour |

- For `number` and `custom`, there is no dropdown. The custom label is shown behind the input field, and looks like a dropdown without a choice.
- For all others, players choose from all units of the type in a dropdown. The dropdown shows the short form of the chosen unit, and the full names in its list. The base unit is preselected, for temperature it is celsius. The unit of the solution is not hinted at.
- The Creator chooses the unit of the solution from the same list.
- Factors that are not obvious: 1 year = 365.25 days, 1 lightyear = 9 460 730 472 580 800 m, 1 mph = 0.44704 m/s.

### Number fields
This applies to players and to the Creator.
- Thousands are separated by spaces automatically while typing: `1 234 567.89`. The cursor stays in the right place.
- The decimal separator is a dot. A typed comma is not accepted, and a short hint points to the dot.
- Negative numbers are allowed.
- Pasted text is accepted if it is a valid number after removing spaces, otherwise it is ignored.
- Numbers are displayed the same way everywhere in the app.

## Video and audio
Only the host controls video and audio, always for everyone at once: play, stop and restart. Players have no controls. Everyone can change their own volume directly at the video or audio, which is the same value as in the settings.

- **Play** starts from the current position, **stop** halts and keeps the position, **restart** plays from the beginning.
- While a video is not playing, players see a black screen instead of a frame of the video. This applies before the first start, after stopping, and after the video has ended.
- The host sees which part of the clip is reached, and a preview of the video even if it is stopped.
- Everyone can enlarge a picture or video with a click, only for themselves. Another click or Escape makes it small again, and so does the solution. For players, the buzzer or answer field stays visible below it, for the host the right side. Everything behind it is darkened, but not for the host.
- An audio is shown as bars that move with the sound, and a progress bar. The bars do not depend on the volume of the user.
- Only one clip can play at a time. Starting another one stops the current one.
- When the solution is revealed, a running clip continues. It stops when the host moves on to the next round.

## Views
The question is at the top. Host and players are arranged as described in [SPEC.md](../../SPEC.md#in-game). Points are shown as dots if the game is won by `firstToReach` with up to 8 points, otherwise as a number.

**Players see**
- the question,
- between the players the buzzer, or the answer field with the button for logging in the answer,
- who has buzzed or logged in an answer,
- a glow at the borders of the screen if it is their turn to answer,
- the answers and the solution as soon as they are revealed.

The `answerHint` is never shown to players.

**The host sees**
- the question, with controls for video and audio,
- the solution and the hint, if it exists, during the whole round,
- no buzzer or answer field, but the answers above the avatars of the players,
- the buttons fitting the current step: timer, correct / wrong, close answering, reveal, confirm, next round / finish game,
- the buttons for ending the round and for editing (points, bans, freeing answers).

## Editor
The Creator shows these fields for a round, in this order:
- **Short name** (optional): next to the number of the round in the title. Only used in the list of rounds in the Creator.
- **Question**: one text, and below any number of images, videos and audios. At least one of them is needed. Media files are chosen from disk or dropped on the question, copied into the battle, and can be previewed, replaced, reordered and removed. Their type is recognized by the file ending.
- **Answer**: a text, or a number for `estimation`. When switching the answer type, the answer is kept if it is valid for the new type.
- **Answer type**: `buzzer`, `input` or `estimation`, with the options of that type.
- **Answer hint** (optional): only shown to the host.

Having only one text is a limitation of the Creator, not of the file format. Files that contain a question with several texts can be played, but the Creator refuses to open them.

The **defaults** of the game contain a text for the question, the answer, the answer hint, and the answer type including its options (`openAgain`, `bannedAfterWrong`, `autoStartTimer`, `unitType`, `unit`). In a new game, the default is `buzzer` with `openAgain` and `bannedAfterWrong` switched on and `autoStartTimer` switched off, and the rest is empty.

### Rounds from media
The defaults have a button for creating one round for each of the chosen media files. A popup shows the short name and all defaults, which can be changed for these rounds.
- `%title%` is replaced with the name of the file without its ending, in all text fields. The short name is prefilled with it.
- For `estimation`, the answer is converted to a number. If this is not possible, the round is created without an answer.
- The rounds are sorted by file name and added behind the regular rounds. Files that cannot be used are skipped and listed afterwards.

### Editing several rounds
If several rounds are selected, the same fields are shown for all of them (see [SPEC.md](../../SPEC.md)).
- If the answer types are different, their options are hidden until a type is chosen for all rounds. If only some of them are estimations, the answer cannot be edited until then either.
- Media files that are the same in all rounds can be replaced, reordered and removed for all of them. Otherwise, they stay as they are, and files can only be added.
