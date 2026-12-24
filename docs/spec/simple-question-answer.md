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
    Buzzed --> Revealed: correct, or wrong and not open again
    Answering --> Judging: host closes answering (input, estimation)
    Answering --> Revealed: host ends the round (buzzer only)
    Judging --> Revealed: host confirms
    Revealed --> [*]: host moves on
```

1. **Answering**: the whole question is shown to everyone at once: all texts, images, videos and audios, in the order they are defined. Buzzers and answer fields are open right away. Videos and audios do not start by themselves (see [Video and audio](#video-and-audio)).
2. **Buzzed** or **Judging**, depending on the answer type, see below.
3. **Revealed**: the solution is shown to everyone, and the points are given. For `input` and `estimation`, the answers of all players are shown as well, marked as correct/wrong or closest.
4. The host moves on to the next round. If the win condition is met or there are no rounds left, the button finishes the game instead.

There are no time limits. The host decides when to move on.

If the browser of the host closes, the interrupted round is played again from the start of step 1.

## Answer types

### Buzzer
- Players buzz by clicking the buzzer or pressing the space bar. Holding the key counts only once.
- The first buzz that reaches the host wins. The buzzer is then locked for everyone, and the player is highlighted for everyone.
- The player who buzzed also gets a clearly visible hint that it's their turn to answer. This is only shown after the host has confirmed the buzz. Until then, the buzzer only shows that it was pressed.
- A running video or audio stops as soon as the buzz is registered.
- The player says the answer aloud, and the host marks it as correct or wrong.
- **Correct**: the player gets the point and the round goes to Revealed.
- **Wrong**: depends on the options of the round:

| Option | Meaning |
| --- | --- |
| `openAgain: false` | The round goes to Revealed. Nobody gets the point. |
| `openAgain: true`, `bannedAfterWrong: true` | Buzzers open again right away, except for players who already answered wrongly in this round. |
| `openAgain: true`, `bannedAfterWrong: false` | Buzzers open again right away for everyone. |

- `bannedAfterWrong` has no effect if `openAgain` is false. The Creator hides it in this case.
- A video or audio stopped by a buzz stays stopped until the host starts it again.
- If nobody knows the answer or all players are banned, the host ends the round and nobody gets the point.

### Input
- Players type an answer (up to 200 characters) and log it in with a button or Enter. A logged in answer cannot be changed.
- Everyone sees which players have logged in an answer, but not what they wrote. Only the host sees the answers, as soon as they are logged in.
- The host closes answering at any time. If all connected players have answered, the host gets a hint, but answering does not close by itself.
- **Judging**: the app marks each answer as correct if it is the same as the solution, ignoring upper and lower case as well as surrounding and repeated spaces. All others are marked as wrong. The host can change every mark and then confirms.
- Players without an answer get no point.

### Estimation
- Players enter a number and, depending on the unit type, choose a unit. Logging in and closing works the same as for `input`.
- **Judging**: the app converts all answers, sorts them by their distance to the solution and marks the closest. If several players are equally close, all of them are marked. The host sees the ranking and confirms. If something needs to be changed, the host edits the points.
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

- For `number` and `custom`, there is no dropdown. The custom label is shown behind the input field.
- For all others, players choose from all units of the type in a dropdown. The base unit is preselected, for temperature it is celsius. The unit of the solution is not hinted at.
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
Only the host controls video and audio, always for everyone at once: play, stop and restart. Players have no controls except their own volume.

- **Play** starts from the current position, **stop** halts and keeps the position, **restart** plays from the beginning.
- While a video is not playing, players see a black screen instead of a frame of the video. This applies before the first start, after stopping, and after the video has ended.
- The host sees which part of the clip is reached, and a preview of the video even if it is stopped.
- An audio is shown as a generic audio symbol that displays whether it is playing.
- Only one clip can play at a time. Starting another one stops the current one.
- When the solution is revealed, a running clip continues. It stops when the host moves on to the next round.

## Views
Both views use the layout of the [in-game sketch](../ingame.png), with the question block as the largest element.

**Players see**
- the question,
- the buzzer or the answer field with the button for logging in the answer,
- who has buzzed or logged in an answer,
- after the reveal the solution, and the answers of everyone for `input` and `estimation`.

The `answerHint` is never shown to players.

**The host sees**
- the question, with controls for video and audio,
- the solution and the hint, if it exists, during the whole round,
- no answer field, but the logged in answers of the players,
- the buttons fitting the current step: correct / wrong, close answering, confirm, end round, next round / finish game.

## Editor
The Creator shows these fields for a round:
- **Short name** (optional): only used in the list of rounds in the Creator.
- **Question**: a list of parts that can be added, reordered and removed. Each part is a text, image, video or audio. At least one is needed. Media files are chosen from disk, copied into the battle, and can be previewed.
- **Answer type**: `buzzer`, `input` or `estimation`, with the options of that type.
- **Answer**: a text, or a number with unit for `estimation`. When switching the answer type, the answer is kept if it is valid for the new type.
- **Answer hint** (optional): only shown to the host.

The **defaults** of the game contain the answer type including its options (`openAgain`, `bannedAfterWrong`, `unitType`, `unit`). In a new game, the default is `buzzer` with `openAgain` and `bannedAfterWrong` switched on.
