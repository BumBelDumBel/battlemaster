# Game: Quick succession

Game type: `quick-succession`. Part of the [Battlemaster spec](../../SPEC.md). The JSON structure is described in [file-formats.md](file-formats.md#gamejson-for-quick-succession).

Many small questions or items follow each other, and the app judges what players do. There are different **kinds** of rounds, which can be mixed within a game:

| Kind | Name | What players do | Who gets points |
| --- | --- | --- | --- |
| `liar` | Who's a liar? | Buzz when something does not fit the statement | Whoever buzzes first, or the opponents if it was wrong |

## Succession

Applies to `liar`.

- **Ready**: every round starts with this step, in which no item is visible. The host can explain what comes next, and starts the round with a button.
- **Countdown**: 3, 2, 1, so that nobody is surprised. Also after every pause.
- **Item**: it is shown for a fixed time of 3 to 30 seconds, as set for the round. Everyone sees the time as a bar. Then the next one follows by itself.

### Pause
- The host can pause at any time. The pause begins **after the current item**, as everyone would get additional time to think otherwise. Until then, it can be taken back. During the countdown, it begins at once.
- The round also pauses by itself if a player disconnects. The host sees who it is, and decides whether to wait.
- After the last item, there is no pause.

### Time
- Only the clock of the host counts. On the screen of a player, the time ends exactly, but a buzz that arrives up to **half a second** late still counts. This is also the gap between two items.
- A buzz always belongs to a certain item. If it arrives after that, it is ignored.
- Pictures are loaded one item ahead, so that nobody has less time because of a slow computer.
- Holding a key only counts once, and does not scroll the page.

### Ending a round early
The host can do this at any time, and has to confirm it. What happens depends on the kind.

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

## Player view
- The statement, and below it the current item in large type with its picture next to it. At the end the list of all items.
- Between the players: the time as a bar, and the buzzer.

## Host view
- The same as for players.
- On the right side: everything that is played with the solutions, and below it what can be done in the current step.

## Game editor
- **Defaults**: the kind of new rounds.
- **Inheritance**: the settings of each kind, for all rounds without own ones.

### Round editor
- The kind of the round. It can be changed, which keeps the texts that both kinds have.
- **Who's a liar?**: the statement, and 2 to 30 items with a text, a picture, or both, and a mark for liars. New rounds have 10 empty items. Items can be reordered by dragging, created from pictures, and pasted with one item per line: `Sydney | liar`. Without the addition, an item fits. A round without any liar gives a warning, as well as equal items.
- **Settings**: inherited from the game, or own values.
