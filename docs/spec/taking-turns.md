# Game: Taking turns

Game type: `taking-turns`. Part of the [Battlemaster spec](../../SPEC.md). The JSON structure is described in [file-formats.md](file-formats.md#gamejson-for-taking-turns).

One player after another has a turn and says an answer aloud, and the host puts it on the board. Whoever makes too many mistakes is out, and the last one standing wins the round. There are different **kinds** of rounds, which can be mixed within a game:

| Kind   | What a player does in a turn | A mistake is |
| ------ | ---------------------------- | ------------ |
| `sort` | Chooses an item and says where it belongs in a list | a wrong place |
| `list` | Names an entry of a list     | something that is not in the list, or was already named |
| `match` | Chooses a value and says which category it belongs to | a wrong category, or a bait |

Everything except for the board is the same for all kinds.

## Round flow

```mermaid
stateDiagram
    [*] --> Turn: round starts
    Turn --> Placed: host places something
    Placed --> Turn: host takes it back
    Placed --> Turn: revealed, next player
    Turn --> Turn: right or strike, next player
    Placed --> Decided: one player or nothing is left
    Turn --> Decided: one player or nothing is left
    Decided --> Turn: host takes back a strike, or starts the tiebreaker items
    Decided --> Finished: host finishes the round
    Turn --> Finished: host ends the round
    Placed --> Finished: host ends the round
    Finished --> [*]: host moves on
```

1. **Turn**: the player whose turn it is says something. It is highlighted whose turn it is, and the screen of this player glows.
2. **Placed**: the host has put it on the board, makes sure that this is what the player meant, and then reveals whether it is right. In a `list`, this step does not exist, as the host already knows whether an answer is right.
3. **Decided**: only one player or nothing is left. Nobody has points yet, so a strike by mistake can still be taken back, which continues the round. The host can show what was not found, one by one or all at once. It looks different from what was found by players.
4. **Finished**: everything is shown, and the points are given.

### Strikes
- Every mistake is a strike. With 1, 2 or 3 of them, as set for the round, a player is **out**: grayed out and skipped. Strikes are shown below the avatar and name of every player.
- Whatever was placed wrongly can be chosen again. Nobody sees earlier mistakes, not even the host, and the log does not name them either. Remembering them is a part of the game.
- The host can give a strike to anyone at any time, or take one back. Whoever was out is then back in. If the last strike is taken back before anything else happens, the same player has the turn again.

### End of a round
- **One player is left**: this player gets the points.
- **Nothing is left** while several players are still in: this depends on the round.

| `nothingLeft` | Who gets the points |
| --- | --- |
| `nobody` (default) | Nobody |
| `everyone` | All players who are not out |
| `fewestStrikes` | Whoever has the fewest strikes. If several have the same number, all of them do. With only 1 strike allowed, this is the same as `everyone`, so the Creator grays it out. |

- **The host ends the round**: nobody gets points. This has to be confirmed.
- In a battle with a single player, the round ends when they are out, without points, or when nothing is left, with points.

### Order of turns
- Players take turns in the order of their tiles. The first turn moves on by one player with every round, including tiebreaker rounds.
- The host can give the turn to any player who is not out, with the menu of the player. Afterwards, it continues from there.
- Disconnected players are not skipped, but the host gets a hint.

### Timer
There is no time limit. The host can start a timer with 5, 10, 15, 20, 30 or 60 seconds to force a move. Everyone sees it, and the last 5 seconds are ticks. Nothing happens by itself when it runs out. It disappears as soon as something is placed or judged, or the turn changes.

## Sort
"Sort these films by their release."

- The list starts with one **reference item** and its value. All other items are in a pile, in a mixed order and without values. The order is calculated from the contents, so it is the same for everyone.
- The list goes from top to bottom in the middle of the screen, from the question down to the space between the players. Items that are not in it yet are on both sides of it. Labels at both ends can say what they mean, e.g. "oldest" and "newest".
- The player says which item belongs between which others. Whether the place is right only depends on the neighbors, as everything in the list is always right. Equal values are right in both orders.
- **Values stay hidden** from players until the round is decided, even those of correctly placed items. So the list shows the order, but not how large the gaps are. Afterwards, the host shows them one by one or all at once. Items that are still in the pile are put into their place with a click.
- The host sees all values from the beginning, and for a placed item whether it is right.

### Tiebreaker items
Optional: 1 to 10 more items for the same list. If all items were placed and several players are still in, the host can start them, or skip them by finishing the round. Strikes remain, and whoever is out stays out. They are not offered if the points already have a single winner, i.e. with `fewestStrikes` if one player alone has the fewest.

| `release` | Meaning |
| --- | --- |
| `oneByOne` (default) | Only one item is available. After a mistake, the next player gets the same one. They follow in the order of the Creator. |
| `allAtOnce` | All of them are in the pile, and players choose as before. |

If they are used up as well, `nothingLeft` decides. These are not the [tiebreaker rounds](../../SPEC.md#ties) of a game.

## List
- Everyone sees the numbers of all places. If the list is not **numbered**, its entries are added one after another, and only the number of found entries is shown.
- The host types the first letters of what was named, which filters the solution on the right side. A click or Enter puts the entry on the board. Entries are also found by their **other names**.
- Naming something again is a strike. If the host searches for such an entry, it is shown as "already named", with a button for the strike next to it.
- **Details** of entries, e.g. "8 849 m", are hidden from players until the round is decided.

## Match
"Which model belongs to which manufacturer?"

- A pair consists of a **category** and a **value**. Categories are in a grid, each with an empty place below it. Values are next to them. Both sides have their own mixed order, calculated from the contents.
- **Right**: the value stays there, and the pair is faded a little, so that the others stand out. **Wrong**: the value goes back to the others.
- **Baits** have no partner. Everyone sees how many there are on each side. Naming one is always a mistake, but it is not revealed that it was a bait. They are marked as soon as the round is decided and everything that was missing is shown.
- The same item can occur several times, e.g. "Volkswagen" for two models. They are interchangeable. This is also true for a bait that looks like an item with a partner: either of them is right, and the other one is the bait.
- As soon as all pairs are found, nothing is left, no matter how many baits there are.

## Views
- **Question**: only a text, as the board needs the space.
- **Board**: the same for everyone. If it does not fit, it scrolls, with a scrollbar that is always visible. Everyone scrolls on their own, but the latest change moves into view for everyone.
- **Players** only watch. The center between them contains the timer, and at the end who got points. With `sort`, this is below the tile of the host instead.
- **Placing** something works by dragging, or by clicking on the item and then on the place. The latter also works with the keyboard.
- **Host**: the solution and the buttons of the current step are on the right. The edit menu and the menu for a right click on a player contain the points, giving and taking back strikes, and giving the turn.
- **Automatic rules** explain the kinds that occur in the game, the number of strikes, and who gets points if nothing is left.

## Editor
- The **defaults** contain the kind of new rounds.
- The **inheritance** contains strikes, points for winning a round, who gets them if nothing is left, and the preselected length of the timer. Rounds can have their own values for all of them except for the timer.
- Several items, entries or pairs can be pasted at once, one per line: `Alien | 1979` or `Volkswagen | Golf`.
- `sort`: all items have the same unit, as in `estimation`. The first item is the reference, unless another one is chosen. The Creator recommends one from the middle, and a button chooses a random one.
- `match`: a category and its value are entered next to each other. If several pictures are added at once, they become categories, and the names of their files become the values.
- Errors: a question, text or value is missing, two items look the same, or two entries have the same name, as only one of them could be found.
- Warnings: two items have the same value, or a bait looks like an item with a partner.
