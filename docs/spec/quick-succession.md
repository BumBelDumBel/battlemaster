# Game: Quick succession

Game type: `quick-succession`. Part of the [Battlemaster spec](../../SPEC.md). The JSON structure is described in [file-formats.md](file-formats.md#gamejson-for-quick-succession).

Many small questions or items follow each other, and the app judges what players do. There are different **kinds** of rounds, which can be mixed within a game:

| Kind | Name | What players do | Who gets points |
| --- | --- | --- | --- |
| `rapid` | Rapid fire | Answer "true" or "false" every time | The last one standing |
| `higherLower` | Higher Lower | Guess whether the next value is higher or lower | The last one standing |
| `liar` | Who's a liar? | Buzz when something does not fit the statement | Whoever buzzes first, or the opponents if it was wrong |

## Succession

Applies to `rapid` and `liar`. "Item" also means the questions of `rapid`.

- **Ready**: every round starts with this step, in which no item is visible. The host can explain what comes next, and starts the round with a button.
- **Countdown**: 3, 2, 1, so that nobody is surprised. Also after every pause.
- **Item**: it is shown for a fixed time of 3 to 30 seconds, as set for the round. Everyone sees the time as a bar. Then the next one follows by itself.

### Pause
- The host can pause at any time. The pause begins **after the current item**, as everyone would get additional time to think otherwise. Until then, it can be taken back. During the countdown, it begins at once.
- The round also pauses by itself if a player disconnects. The host sees who it is, and decides whether to wait.
- After the last item of `liar`, there is no pause. For `rapid`, there is one even if the round is decided, so that the host can correct strikes before it ends.
- For `rapid`, only players who are still in matter for this.

### Time
- Only the clock of the host counts. On the screen of a player, the time ends exactly, but a buzz that arrives up to **half a second** late still counts. This is also the gap between two items.
- A buzz always belongs to a certain item. If it arrives after that, it is ignored.
- Pictures are loaded one item ahead, so that nobody has less time because of a slow computer.
- Holding a key only counts once, and does not scroll the page.

### Ending a round early
The host can do this at any time, and has to confirm it. What happens depends on the kind.

## Strikes
For `rapid` and `higherLower`, with the same rules as in ["Taking turns"](taking-turns.md):

- With 1, 2 or 3 strikes, as set for the round, a player is out, and keeps watching. Everyone sees the strikes on the tiles.
- Everyone who makes a mistake gets a strike at the same time. **Nobody can win by everyone failing**: if all remaining players would be out at once, nobody gets a strike, and it continues.
- **The last one standing** wins the round and gets the points, 1 by default.
- **If nothing is left** and several players are still in, a setting decides who gets the points: nobody (default), everyone left, or the fewest strikes.
- The host can give a strike or take one back, by right-clicking on a player or in the edit menu. Whoever was out can be back in. For `rapid`, this is possible during a pause, and for `higherLower` at any time before the round is over.
- Someone who plays alone gets the points if they are still in at the end.
- If the host ends the round early, nobody gets points.

## Rapid fire
"The sun is a star." True or false?

```mermaid
stateDiagram
    [*] --> Ready: round starts, only the name of the kind is shown
    Ready --> Countdown: host starts
    Countdown --> Question: 3 seconds
    Question --> Reveal: time is over, or everyone has answered
    Reveal --> Question: 2 seconds
    Reveal --> Paused: host has paused
    Paused --> Countdown: host continues
    Paused --> Finished: host continues, decided or nothing left
    Reveal --> Finished: decided, or nothing left
    Finished --> [*]: host moves on
```

- There are 5 seconds for each question by default, and then the solution is shown for 2 seconds (1 to 10). Both can be changed.
- Players click on "True" or "False", or press the up arrow for true and the down arrow for false. Until the reveal, others only see that someone has answered. The host sees the answers.
- **No answer is a mistake**, except for players who have lost the connection during this question. Whoever was already away gets strikes as usual, as the host has decided to go on without them.

| Answers | Meaning |
| --- | --- |
| Immediately (default) | The first choice counts. As soon as all connected players who are still in have answered, the reveal follows. |
| Until the time is up | The choice can be changed. Every question takes its full time. |

At the end, everyone sees all questions that were played, with the right answers, and who was right, wrong, or has not answered.

### Questions and the shared list
A game has one **shared list** of questions. In addition, every round can have its own ones, which are played first. What happens after them:

| End | Meaning |
| --- | --- |
| Shared list (default) | It continues with the shared list, until the round is decided or the list is used up. |
| Shared list, up to a limit | It continues with at most this many questions of the shared list. |
| Round ends | Only the own questions are played. |

- Every round continues where the last one has stopped. Every question that was shown is used up, so questions never repeat.
- **If the shared list is used up**, rounds without own questions are skipped, also as tiebreakers. Rounds with own questions are still played, and end after them. If no other round is left, the game ends with the normal rules for ties. See [rounds that are skipped](../../SPEC.md#rounds-that-are-skipped).
- If a battle is resumed, the interrupted round starts again with the same questions. In the step "Ready", the host can **skip** questions that everyone already knows, and undo this. Skipped questions are used up, and do not count for the limit of the round. One question always remains.

## Who's a liar?
"I am a capital city." Then: Paris, Rome, Sydney, ...

```mermaid
stateDiagram
    [*] --> Ready: round starts, statement is shown
    Ready --> Item: host starts, countdown
    Item --> Item: time is over, next item
    Item --> Buzzed: first buzz, the time stops
    Buzzed --> Revealed: host reveals liar or truth, points are given
    Revealed --> Rest: host continues
    Rest --> Item: rest of the time is over, next item
    Item --> Over: time of the last item is over
    Rest --> Over: time of the last item is over
    Over --> Finished: host shows the list of all items
    Finished --> [*]: host moves on
```

1. The statement is visible during the whole round.
2. **Nobody buzzes**: the next item follows, and nobody is told whether it was a liar.
3. **Somebody buzzes**, by clicking or with the space bar, because the item does **not** fit. The first buzz counts, and the time stops. Everyone sees who it was. The host reveals whether the item is a liar, which gives the points right away. When the host continues, the rest of the time runs down. Nobody can buzz at this item anymore.
4. After the last item, the host shows the **list of all items**: whether each of them was a liar, and who has buzzed. This finishes the round.

| What happens | Result |
| --- | --- |
| Buzz, and it is a liar | The player gets 1 point |
| Buzz, but it fits | All opponents get 1 point. As a setting: the player loses points, or nothing happens |
| Nobody buzzes | No points |

- **Players see neither how many items there are, nor how many liars**, and not even the number of the item. The host sees everything from the beginning.
- If the host ends the round early, all points remain, and the list only contains the items that were shown.
- Nobody is out, and everyone can buzz again at the next item.
- For match points, one right buzz counts.

## Higher Lower
"Which country has more inhabitants?" France has 68 million. Does Italy have more or fewer?

```mermaid
stateDiagram
    [*] --> Choosing: round starts with the first two items
    Choosing --> Revealed: host reveals the value
    Revealed --> Choosing: host continues, the right item moves to the left
    Revealed --> Finished: decided, or nothing left
    Finished --> [*]: host moves on
```

1. Two items are next to each other. The left one shows its value, the right one does not.
2. Everyone chooses "Higher" or "Lower" at the same time, by clicking or with the up and down arrows, and **logs in** with the button or the Enter key. Until then, the choice can change. Others only see who has logged in. The host sees all choices.
3. The host **reveals** the value when everyone is ready. It counts up, and everyone sees who has chosen what. A choice that was not logged in counts as well. No choice at all is a mistake, except for players who are not connected.
4. The host continues, so the right item moves to the left, and the next one appears.

- There is no countdown, and no pause is needed, as the host sets the pace.
- **If both values are the same**, both choices are right.
- **Timer**: the host can start one at any time. As a setting, it starts with every item. At the end, it logs in all choices, or does nothing. It never reveals the value.
- At the end, everyone sees all items that were played, with their values and who was right or wrong.
- The value is not part of what the app sends to players before it is revealed.

## Player view
- **Rapid fire**: the number of the question, and the question in large type with its picture next to it. Between the players: the time as a bar, and both buttons. The tiles show who has answered, and after the reveal what, and who was wrong.
- **Higher Lower**: the question, and below it both items with their pictures and values. Between the players: the timer, both buttons, and the login.
- **Who's a liar?**: the statement, and below it the current item in large type with its picture next to it. At the end the list of all items.
  Between the players: the time as a bar, and the buzzer.

## Host view
- The same as for players.
- On the right side: everything that is played with the solutions (for "Rapid fire" the next 20 questions, and how many are left), and below it what can be done in the current step.

## Game editor
- **Defaults**: the kind of new rounds.
- **Inheritance**: the settings of each kind, for all rounds without own ones.
- **Shared list**: up to 500 questions for "Rapid fire", with the same editor as the questions of a round. The page shows how far they will reach, e.g. "40 questions for 4 rounds, about 10 for each". What rounds with a limit can use is reserved for them. Fewer than 10 for each round without a limit are a warning.

### Round editor
- The kind of the round. It can be changed, which only keeps the short name.
- **Rapid fire**: up to 100 questions with a text, a picture, or both, and whether they are true. They can be reordered by dragging, mixed once with a button, created from pictures, and pasted with one question per line: `The sun is a star | true`. Below is what happens after the last one. A round for which there would be no question at all is an error. Tiebreaker rounds without own questions give a warning, as they might be skipped.
- **Higher Lower**: a question, and 3 to 50 items with a text, a picture, or both, and a **value**. All of them have the same quantity and unit, as in ["Sort"](taking-turns.md). Both buttons can have other texts, e.g. "Earlier" and "Later". Items can be reordered, mixed once, created from pictures, and pasted: `France | 68000000`. Equal values next to each other give a warning.
- **Who's a liar?**: the statement, and 2 to 30 items with a text, a picture, or both, and a mark for liars. New rounds have 10 empty items. Items can be reordered by dragging, created from pictures, and pasted with one item per line: `Sydney | liar`. Without the addition, an item fits. A round without any liar gives a warning, as well as equal items.
- **Settings**: inherited from the game, or own values.
