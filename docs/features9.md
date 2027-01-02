# Features & Improvements 9: Game "Taking turns"

The second type of game. One player after another has a turn, and whoever makes too many mistakes is out. Extends [SPEC.md](../SPEC.md) and [file-formats.md](spec/file-formats.md).

**Do not commit this file.** Nothing in here is implemented yet.

Game type: `taking-turns`. Each round is one of these kinds, which can be mixed within a game:

| Kind    | What players do on their turn                             | Who judges |
| ------- | --------------------------------------------------------- | ---------- |
| `sort`  | Choose an item, and say where it belongs in a sorted list | The app    |
| `list`  | Name an entry of a hidden list                            | The host   |
| `match` | Choose two items that belong together                     | The app    |

Players say everything aloud, and only the **host** operates the game. Everyone sees the same board. Players have no controls.

## 1. Common rules

### 1.1 Course of a round

```mermaid
stateDiagram
    [*] --> Turn: round starts, question and board are shown
    Turn --> Placed: host places what the player has said (sort, match)
    Placed --> Placed: host moves it to another place
    Placed --> Turn: host takes it back
    Placed --> Turn: host reveals, next player
    Turn --> Turn: host reveals an entry or gives a strike (list), next player
    Placed --> Decided: one player left, or nothing left
    Turn --> Decided: one player left, or nothing left
    Decided --> Turn: host takes back the last strike, or starts the tiebreaker items (sort)
    Decided --> Finished: host finishes the round
    Turn --> Finished: host ends the round
    Finished --> [*]: host moves on
```

1. **Turn**: one player is highlighted for everyone, and their screen glows. They say their answer.
2. **Placed** (only `sort` and `match`): the host puts it on the board. Everyone sees it there, marked as not confirmed. The host makes sure that it is what the player meant, and can still move it or take it back.
3. **Reveal**: a correct answer stays on the board. A wrong one is a **strike**. In both cases, it's the next player's turn.
4. **Decided**: see [1.3](#13-end-of-a-round). The host can reveal whatever is still hidden, one by one or all at once.
5. **Finished**: the points are given, and everything is visible.

### 1.2 Strikes

- With **1, 2 or 3 strikes**, a player is out. This is set for each round or inherited from the game, 1 by default.
- Everyone sees the strikes on the tile of each player. Whoever is out is grayed out and skipped.
- **After a mistake, the item goes back** to those that can be chosen, for `sort` as well as for `match`. Nothing is revealed except that it was wrong. So everyone else can use this knowledge, and the round does not get shorter because of mistakes.
- The board does not list earlier mistakes. Remembering them is part of the game, and the host does not see them either.
- The host can give or take back a strike at any time, e.g. if a player passes. Someone who was out is then back in.

### 1.3 End of a round

A round is decided as soon as only one player is left, or nothing is left to play.

| Situation                                   | Who gets the points (1 by default) |
| ------------------------------------------- | ---------------------------------- |
| Only one player is left                     | This player                        |
| Nothing is left, and several players remain | Depends on the setting below       |
| The host ends the round early               | Nobody                             |

**If nothing is left**, set for each round or inherited from the game:

| Setting          | Meaning                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| Nobody (default) | Nobody gets points, and the next round follows                                                   |
| Everyone left    | All players who are not out get the points                                                       |
| Fewest strikes   | Whoever has the fewest strikes gets the points. If several have the same number, all of them do. |

- With only 1 strike allowed, "Everyone left" and "Fewest strikes" are the same. The Creator then grays out the latter.
- `sort` can have [tiebreaker items](#21-tiebreaker-items), which are played before this setting applies.
- A decided round does not finish by itself. So a strike by mistake can still be taken back.
- In a battle with a single player, the round ends when they are out, without points, or when nothing is left, with points.

### 1.4 Order of turns

- Players take turns in the order of their tiles. The first turn moves on by one player with every round, as starting can be an advantage or a disadvantage. This includes tiebreaker rounds.
- The host can give the turn to any player who is not out, with the menu of the player. This is also how a disconnected player is skipped. Afterwards, it continues from there.
- A disconnected player keeps their place and strikes. The app does not skip them by itself, but the host gets a hint.

### 1.5 Timer

- There is **no time limit**. The host can start a timer at any time to force a move, with 5, 10, 15, 20, 30 or 60 seconds. It works like the one after a buzz: everyone sees it, the last 5 seconds are ticks, and the screen of the player glows.
- **Nothing happens by itself** when it runs out. The host decides whether to give a strike, which also passes the turn to the next player.
- It disappears as soon as something is placed or judged, or the turn changes.
- The preselected length is set in the game, 15 seconds by default.

## 2. Sort

"Sort these films by their release."

- The list starts with one **reference item** and its value. All other items are in a pile, in a mixed order and without values.
- The player chooses an item and says where it belongs: between two items, or at one of the ends. The host drags it there.
- When it is revealed, the app checks whether the place is right. If so, it stays in the list, otherwise it goes back to the pile.
- **Values stay hidden** for players until the round is decided, even those of correctly placed items. Only the value of the reference item is visible. So the list shows the order, but not how large the gaps are.
- When the round is decided, the host reveals the values one by one or all at once. Items that are still in the pile are put into their correct place with a click, and look different from those that were placed by players.
- Everything in the list is always correct. An item is therefore right if its value fits between its neighbours. Equal values are correct in both orders. The Creator warns about them, as they can be confusing.
- Labels at both ends show the direction, e.g. "oldest" and "newest".
- The host sees all values from the beginning, and for a placed item whether it is right.

**Creating**

- A question, and 3 to 20 items with a text, a picture, or both, and a **value**. One of them is the reference, by default the first one. The Creator recommends one from the middle. A button chooses a random one.
- The values have a common unit type as in `estimation`: number, years ([new](features8.md#73-new-unit-year)), dates, or a unit such as km. All items use the same unit.
- Ascending or descending, and labels for both ends.
- Several items can be pasted at once, one per line with the value at the end: `Alien | 1979`.

### 2.1 Tiebreaker items

Optional: a second set of items for the same list, which is only played if **all items were placed and several players are still in**.

- The host starts them with a click, or skips them. They are added to the existing list, and strikes remain. Whoever is out stays out.
- They are not needed if the points already have a single winner, i.e. with "Fewest strikes" if one player alone has the fewest.

| Setting              | Meaning                                                                                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| All at once          | All of them are in the pile, and players choose as before                                                                                                                      |
| One by one (default) | Only one item is available, and the player whose turn it is has to place it. After a mistake, the next player gets the **same** item. They follow in the order of the Creator. |

- If they are used up as well, the setting for [the end of a round](#13-end-of-a-round) decides.
- They are entered below the normal items, 1 to 10 of them, with the same unit. The reference item cannot be one of them.
- These are not the [tiebreaker rounds](../SPEC.md#ties) of a game, which still exist. They only decide a single round.

## 3. List

"The 20 highest grossing films."

- Everyone sees an empty list with numbers. The player names an entry.
- The host types the first letters, which filters the list on the right side, and reveals the entry with a click or Enter. If it is not in the list, the host gives a strike.
- **Naming something that is already revealed is a strike.** As all revealed entries stay on the screen, this should hardly ever happen. If the host searches for such an entry, it is shown as "already named", with the button for the strike next to it.
- When the round is decided, the host can reveal the remaining entries one by one. For everyone, they look different from those that were named. This is the same for all three kinds.
- The **details** of entries, e.g. "2.9 billion $", also stay hidden for players until then.

**Creating**

- A question, and 2 to 50 entries. Several can be pasted at once.
- Optional for each entry: **other names** (separated by `|`) for the search of the host, and a **detail** that is shown at the end, e.g. "2.9 billion $".
- **Numbered** (on by default): the order of the entries is a ranking, and an entry appears at its place. If it is off, e.g. for "Countries in the EU", entries are added one after another, and only their total number is shown.

## 4. Match

"Which model belongs to which manufacturer?"

A pair consists of a **category** and a **value**. Both can be anything, a text, a picture, or both.

- The categories are in a **grid**, each with an empty place below it. The values are in a **list** next to the grid. Both are in a mixed order.
- The player names a value and a category. The host drags the value to the place below the category, where it is marked as not confirmed. The host makes sure that this is what the player meant, and then checks it.
- **Correct**: the value stays there, and both are faded a little, so that the remaining ones stand out.
- **Wrong**: the value goes back to the list, and the player gets a **strike**.
- **Baits** have no partner: categories whose place stays empty, or values that fit nowhere. Everyone sees how many there are of each. Naming a bait is always a mistake, but it is not revealed that it was one.
- As soon as all real pairs are found, nothing is left to play.
- When the round is decided, the host puts the remaining values into their places, one by one or all at once. Then the baits are marked.
- The host sees from the beginning which value belongs to which category.

**Creating**

- A question, and 2 to **20 pairs**. They are entered next to each other.
- 0 to **5 baits** for categories and for values each, so at most 25 items on each side. Both numbers are independent of each other. New rounds have 8 empty pairs and 2 empty baits on each side.
- An optional heading for the grid and the list, e.g. "Manufacturer" and "Model".
- **The same item can occur several times**, e.g. the category "Volkswagen" for two models. They are then interchangeable, and each of them is correct.
- This also applies to a bait that is the same as an item with a partner. As long as the partner is free, either of them is correct, and whichever is left over in the end is the bait. The Creator shows a warning, as this is hard to understand for players.
- Pairs can be pasted, one per line: `Volkswagen | Golf`.

## 5. Views

- **Question**: a text at the top, without media, as the board needs the space.
- **Board**: takes the main space, for everyone the same. Items get smaller if there are many. If they would become too small to recognize, the board **scrolls** instead, with a scrollbar that is always visible. Everyone scrolls on their own, but whatever the host has just placed moves into view for everyone.
- **Whose turn it is** is shown by highlighting the tile of the player. The center between the players only contains the timer.
- **Host**: places items directly on the board, by dragging or by clicking on the item and then on the place. On the right are the buttons for the current step (reveal, take back, strike, timer, finish), and the solution.
- The edit menu and the menu of a player contain: points, give or take back a strike, and "It's their turn".
- **Automatic rules** explain only the kinds that occur in the game, the number of strikes, and who gets points if nothing is left.

---

## 6. Proposed implementation

### 6.1 File format

`formatVersion` is raised by one, [without conversions](features7.md#52-file-format).

```json
{
    "name": "Order, please",
    "winCondition": { "type": "firstToReach", "value": 3 },
    "inheritance": { "strikes": 1, "points": 1, "nothingLeft": "nobody", "timerSeconds": 15 },
    "defaults": { "kind": "sort" },
    "rounds": [
        {
            "kind": "sort",
            "question": "Sort these films by their release",
            "unitType": "year",
            "direction": "ascending",
            "startLabel": "oldest",
            "endLabel": "newest",
            "reference": 1,
            "items": [
                { "text": "Jaws", "value": 1975 },
                { "text": "Alien", "image": "alien.png", "value": 1979 },
                { "text": "Speed", "value": 1994 }
            ],
            "tiebreaker": {
                "release": "oneByOne",
                "items": [{ "text": "Gravity", "value": 2013 }]
            }
        },
        {
            "kind": "list",
            "question": "The highest mountains",
            "strikes": 3,
            "numbered": true,
            "entries": [{ "text": "Mount Everest | Sagarmatha", "detail": "8 849 m" }, { "text": "K2" }]
        },
        {
            "kind": "match",
            "question": "Which model belongs to which manufacturer?",
            "nothingLeft": "fewestStrikes",
            "strikes": 2,
            "categoryLabel": "Manufacturer",
            "valueLabel": "Model",
            "pairs": [
                { "category": { "text": "Volkswagen" }, "value": { "text": "Golf" } },
                { "category": { "text": "Opel" }, "value": { "text": "Corsa" } }
            ],
            "categoryBaits": [{ "text": "Fiat" }],
            "valueBaits": [{ "text": "Mustang" }]
        }
    ]
}
```

`strikes`, `points` and `nothingLeft` of a round are inherited if they are missing. Points are whole numbers from 0 to 100. `nothingLeft` is `nobody`, `everyone` or `fewestStrikes`, and `release` is `oneByOne` or `allAtOnce`.

### 6.2 Code

- A new folder `src/games/taking-turns/`, built like the existing game, and one line in `registry.ts`. The Creator has to ask for the type of a new game, which has only been prepared so far.
- **One round logic for all kinds** (turns, strikes, end, timer). A kind only answers three questions: is this move possible, is it right, and is anything left?
- `PlayerMark` gets "out" and "turn", and the tile of a player can show strikes.
- Events for the [log](features7.md#3-log): turn, placed, right, wrong, strike given or taken back, out.

**Common parts.** Games must not use code of each other, so whatever several of them need has to move out of the existing game first. This is a pull request of its own, without any visible change:

| Part                                                     | Today                                     | Moves to              | Needed by                                 |
| -------------------------------------------------------- | ----------------------------------------- | --------------------- | ----------------------------------------- |
| Timer: state, lengths, buttons                           | `simple-question-answer`                  | `domain/`, `widgets/` | all                                       |
| Inherited values: own or inherited, summary              | `simple-question-answer`                  | `widgets/`            | all                                       |
| Points of a buzzer: correct, effect of a wrong answer    | `simple-question-answer`                  | `domain/`, `widgets/` | Who's a liar                              |
| Value with a unit: editor, units, display                | `simple-question-answer`                  | `widgets/`            | Sort, Higher Lower                        |
| Draft and login of an answer                             | `simple-question-answer`                  | `domain/`             | Rapid Fire, Higher Lower                  |
| Creating rounds or items from files                      | `simple-question-answer`                  | `presentation/`       | everything with pictures                  |
| Dots for the points                                      | `simple-question-answer`                  | `widgets/`            | all                                       |
| `ItemCard`, comparing texts, pasting lists               | new, [features8.md](features8.md#82-code) | `domain/`, `widgets/` | all                                       |
| **Strikes**: who is out, last one standing, nothing left | new                                       | `domain/strikes.ts`   | all rounds here, Rapid Fire, Higher Lower |

Whatever only one game needs stays there, e.g. the answer types, the effects of media, and the turns.

Details that are easily missed:

- **Mixed order**: calculated from the contents, so that it is the same for everyone and after resuming. Otherwise, the pairs would stand next to each other.
- **Values, details and partners are not sent** to players until they are revealed. For a correctly placed item, only its place is sent. They do have the file, but the board must not know more than it shows.
- **First turn**: the number of the round decides, so nothing has to be remembered between rounds. It is also right after resuming a battle.
- **Points only when finishing**: points of a round can only be added, not taken back. The step "Decided" solves this.
- Dragging has to work with the keyboard as well. The existing sorting of the Creator is a list with selection, and only partly suitable.

### 6.3 Order

1. **Common parts**, moved out of the existing game
2. The game with turns, strikes and timer, and **List** as the simplest kind
3. **Sort**, with the tiebreaker items
4. **Match**

## 7. Decisions

1. Sort, List and Match are kinds of rounds in one new game.
2. The last one standing gets the point, with 1, 2 or 3 strikes, for all kinds.
3. If nothing is left and several players remain: nobody gets points by default. Alternatively, everyone who is left, or whoever has the fewest strikes.
4. After a mistake, the item goes back to those that can be chosen (Sort, Match). Earlier mistakes are not shown, not even to the host.
5. The host places items, makes sure that they are placed correctly, and then reveals.
6. Values stay hidden until the end of the round, also those of correct answers (Sort, List).
7. Sort can have tiebreaker items, all at once or one by one.
8. Match has a grid of categories and a list of values, with up to 20 pairs and 5 baits on each side.
9. Match: everyone sees the number of baits, but not that a wrong answer contained one.
10. List: an entry that was already named is a strike.
11. No time limit. The host can start a timer, and decides about the strike when it runs out.
12. The host finishes a decided round with a click, so that a strike can still be taken back.
13. The first turn moves on with every round.
14. Questions only have a text, but items of Sort and Match can have pictures.
15. Tiebreaker items are played if several players are still in, no matter whether there were mistakes before ([2.1](#21-tiebreaker-items)).
16. Tiebreaker items one by one: after a mistake, the next player gets the same item ([2.1](#21-tiebreaker-items)).
17. The value of the reference item is visible from the beginning ([2](#2-sort)).
18. Match: the numbers of baits are shown separately for categories and values ([4](#4-match)).

## 8. Not included

- Players move items on their own screen
- Points for single correct answers
- Audio or video as an item
- Lists that are loaded from the internet

---

## Original draft

From [features7.md](features7.md#original-draft):

> - Sort: A bunch of items is given, each with a hidden value attached to it (like person - age, film - release year, car - horsepowers). Game is started with a reference item and value. Players iteratively pick an item and sort it into the list. First to make 1 / 2 / 3 mistakes is out and loses the round. If nobody fails, we move on to the next round with no points.
> - List: Similar to sort, a unfilled list of 10 / 20 / 30 items is given with a topic (e.g. top 30 movies on imdb, top 20 highest grossing games, top 30 companies by market value). Players have to name an entry. Correct ones are put in, if you name an incorrect one you get a strike. As above, with 1 / 2 / 3 strikes you lose the round.
> - Matching Game: Players are given 2 x 10 items. They have to match the items of one category into the items of category 2. E.g. "Birthday - Name", "Historic Event - Date", "Model name - Car manufacturer", etc. 2 items on both sides do not have a matching partner, they are bait.

From the feedback:

> - For sort and matching: After a player makes a mistake, that item goes back into the pile of items to choose. This is important as increases the chance of players actually being kicked out of the game. It also increases tactical thought: One player gets something wrong, another one can use the knowledge gained by that.
> - Moving the items in Sort and Matching is done by host, the players see it. Host first places, then reassures himself if placed correctly, then reveals.
> - List: Yes double mentions should be a strike. Although I hope this doesn't happen at all, the list with all revealed (correct) ones should be on the screen for everyone :D
> - No hard limit is enforced, host has the option to start a timer like with a buzzer question in the simple question answer game to force a move.
> - Matching should also work on the strike system.
