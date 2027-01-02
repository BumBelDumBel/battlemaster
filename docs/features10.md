# Features & Improvements 10: Game "Quick succession"

The third type of game. Many small questions follow each other, and the app judges them. Extends [SPEC.md](../SPEC.md) and [file-formats.md](spec/file-formats.md).

**Do not commit this file.** Nothing in here is implemented yet.

Game type: `quick-succession`. Each round is one of these kinds, which can be mixed within a game:

| Kind          | Name in the Creator | What players do                                            | Who gets points                                        |
| ------------- | ------------------- | ---------------------------------------------------------- | ------------------------------------------------------ |
| `rapid`       | Rapid fire          | Everyone answers "true" or "false" every time              | The last one standing                                  |
| `liar`        | Who's a liar?       | Buzz when something does not fit the statement             | Whoever buzzes first, or the opponents if it was wrong |
| `higherLower` | Higher Lower        | Everyone guesses whether the next value is higher or lower | The last one standing                                  |

## 1. Common rules

### 1.1 Course of a round

This is the course of `rapid`. The one of `liar` starts in the same way, but goes on differently, see [3](#3-whos-a-liar). The simpler course of `higherLower` is in [4](#4-higher-lower).

```mermaid
stateDiagram
    [*] --> Ready: round starts, only the title is shown
    Ready --> Countdown: host clicks on "Start"
    Countdown --> Item: 3 seconds
    Item --> Reveal: time is over, or everything is answered
    Reveal --> Item: 2 seconds
    Reveal --> Paused: host has paused
    Paused --> Countdown: host continues
    Reveal --> Finished: decided, or nothing left
    Ready --> Finished: host ends the round
    Item --> Finished: host ends the round
    Paused --> Finished: host ends the round
    Finished --> [*]: host moves on
```

1. **Ready**: the host can explain what comes next, without a question being visible. For "Who's a liar?", the statement is already shown.
2. **Countdown**: 3, 2, 1, so that nobody is surprised.
3. **Item**: the question or item is shown for a fixed time. Everyone sees the remaining time.
4. **Reveal**: everyone sees what was right, and what has happened. Then the next one follows by itself.
5. **Finished**: an overview of everything that was played, with the right answers and who has answered what.

**Times** are set for each game, and can be changed for a round: the time per item (3 to 30 seconds), and for rapid fire the time of the reveal (1 to 10 seconds, 2 by default).

### 1.2 Strikes

Rapid fire and Higher Lower have the same strikes as ["Taking turns"](features9.md#12-strikes):

- With **1, 2 or 3 strikes**, a player is out. The default is 1, so the first mistake is enough. Everyone sees the strikes on the tiles. Whoever is out keeps watching.
- All players who make a mistake get a strike at the same time.
- **Nobody can win by everyone failing**: if all remaining players are on their last life and all of them make a mistake, nobody gets a strike, and it continues. In all other cases, strikes count as usual, also if everyone is wrong.
- **The last one standing** wins the round and gets the points, 1 by default.
- **Nothing left**: if the questions run out and several players are still in, the same setting as in ["Taking turns"](features9.md#13-end-of-a-round) decides: nobody (default), everyone left, or the fewest strikes. Then the next round follows.
- The host can give or take back a strike during a pause, e.g. after connection problems. Someone who was out is then back in.
- In a battle with a single player, the round goes on until they are out, without points, or until nothing is left, with points.

### 1.3 Pausing

- The host can pause at any time. A pause always begins **after the current item**, as everyone would get additional time to think otherwise.
- The game also pauses by itself if a player who is still in **disconnects**. The host then decides whether to wait.
- Every continuation starts with the countdown.

### 1.4 Time

- Only the clock of the host counts. An answer or buzz that arrives up to half a second late still counts, as it was given in time but took a while to arrive. On the screen of the player, the time ends exactly.
- An answer always belongs to a specific question. If it arrives after that, it is ignored, and never counts for the next one.

## 2. Rapid fire

"The sun is a star." True or false?

- **5 seconds per question** by default. This includes reading.
- Players click "True" or "False", or press the **up** arrow for true and the **down** arrow for false. Others only see that someone has answered, but not what.
- No answer counts as a mistake. Whoever disconnects during a question does not get a strike for it.

| Answering             | Meaning                                                                                                                       |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Immediately (default) | The first choice counts and cannot be changed. If everyone who is still in has answered, the reveal follows right away.       |
| Until the time is up  | The choice can be changed as often as you want. Whatever is chosen at the end counts, and every question takes its full time. |

This is set for each round or inherited from the game.

### 2.1 Questions of a round

A game has one **shared list** of questions, the pool. In addition, every round can have questions **of its own**. They are always played first. What happens after the last one is the **end** of the list:

| End                  | Meaning                                                                              |
| -------------------- | ------------------------------------------------------------------------------------ |
| Round ends           | No more questions. The setting for "nothing left" applies.                           |
| Shared list          | It continues with the shared list, until the round is decided or the list is used up |
| Shared list, up to X | It continues with at most X questions of the shared list. Then the round ends.       |

So there are three ways of using it:

- **Only the shared list**: rounds without questions of their own. You only need one long list, and each round takes as many as it needs. This is the default for new rounds.
- **Only own questions**: for rounds with a topic, e.g. "Only questions about animals".
- **Both**: a round with a topic, and some questions of the shared list as a tiebreaker. With "up to X", a single round cannot use up the whole list.

Rules:

- **Every round continues where the last one has stopped.** A question that was shown is used up, even if the round ended with it. Questions never repeat.
- A round that ends with "Round ends" needs at least one question of its own. Otherwise, this is an error.
- **If the shared list is used up**, rounds without questions of their own are **skipped**. Rounds with own questions are still played, but end after them. If no other round is left, the game ends as if all rounds had been played, with the normal rules for ties.
- Tiebreaker rounds of the game follow the same rules. The Creator recommends own questions for them, as they would be skipped as well otherwise.
- The order is the one in the list. A button in the Creator mixes it once.
- The Creator shows how far the shared list will reach: "40 questions for 4 rounds, about 10 for each". **Fewer than 10 per round** are a warning.
- The host always sees how many questions are left.
- If a battle is resumed, the interrupted round starts again **with the same questions**, as nothing is saved during a round. The host can skip questions that everyone already knows, in the step "Ready".

## 3. Who's a liar?

"I am a capital city." Then: Paris, Rome, Sydney, ...

```mermaid
stateDiagram
    [*] --> Ready: round starts, statement is shown
    Ready --> Item: host clicks on "Start", countdown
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

1. The statement stays visible during the whole round. The items appear one after another, for **10 seconds** each by default.
2. **Nobody buzzes**: the time runs out, and the next item follows by itself. Nobody is told whether it was a liar.
3. **Somebody buzzes**, by clicking or with the space bar, because the item does **not** fit. The first buzz counts:
    - The round is **halted**, and the time stops. Everyone sees who has buzzed, and the item stays visible. There is no time limit, so everyone can talk or complain about it.
    - The host **reveals** whether the item was a liar. The points are given right away.
    - The host **continues**, and the rest of the time of this item runs down. Nobody can buzz anymore, as the item is already solved. Then the next one follows.
4. **After the last item**, the time simply runs out, and no other item appears.
5. The host shows the **list of all items**: whether each of them was a liar or the truth, and who has buzzed. So everyone can see what they have missed. This finishes the round.

| What happens           | Result                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------ |
| Buzz, and it is a liar | The player gets 1 point                                                              |
| Buzz, but it fits      | All opponents get 1 point. As a setting: the player loses points, or nothing happens |
| Nobody buzzes          | No points                                                                            |

- **Players see neither how many items there are, nor how many liars.** The number of the item is not shown either. The host sees all of it, and from the beginning which items are liars.
- Nobody is out, and everyone can buzz again at the next item.
- Between two items, there is a gap of half a second. A buzz that was given in time but arrives late still counts for the right item, and a buzz that comes too late does not hit the next one.
- The [pause](#13-pausing) also exists here, e.g. if someone disconnects. It begins after the time of the current item.
- If the host ends the round early, all points that were given remain, and the list only contains the items that were shown.
- The points of a single round can be high. A `firstToReach` for these games should therefore be higher, e.g. 10. The Creator does not change it by itself.

## 4. Higher Lower

"Which country has more inhabitants?" France has 68 million. Does Italy have more or fewer?

### 4.1 Playing

1. Two items are next to each other. The **left** one shows its value, the **right** one does not.
2. All players choose "Higher" or "Lower" at the same time, by clicking or with the up and down arrows, and **log in**. Until then, they can change their choice. Others only see who has logged in.
3. There is **no time limit**. The host reveals the value when everyone is ready. A choice that was not logged in counts as well, no choice at all is a mistake.
4. **Reveal**: the value of the right item counts up, and everyone sees who has chosen what. Every mistake is a [strike](#12-strikes).
5. With a click of the host, the right item moves to the left, and the next one appears.

- The round ends as for rapid fire: with the last one standing, or if nothing is left.
- If both values are the same, both answers are correct.
- The host can start a **timer** at any time, as for the login types of the existing game, with or without closing by itself. It can also start automatically, which is off by default.
- There is no countdown, and no pause is needed. If someone disconnects, the host can wait before revealing. If the host reveals anyway, a disconnected player without a choice does not get a strike.

### 4.2 Creating

- A question, and 3 to 50 items with a text, a picture, or both, and a **value**. All of them have the same unit, as for [Sort](features9.md#2-sort).
- The labels of both buttons can be changed, e.g. "More" and "Fewer", or "Earlier" and "Later".
- The items are played in the order of the list. A button mixes them once.
- Equal values next to each other give a warning.
- Several items can be pasted at once, one per line: `France | 68000000`.

## 5. Creating

- **Rapid fire**: a table with the statement, an optional picture, and "true" or "false". Below it is the end of the list. The **shared list** is on a page of its own in the game, and looks the same.
- **Who's a liar?**: the statement, and 2 to 30 items with a text, a picture, or both, and a switch "Liar". New rounds have 10 empty items. A round without any liar gives a warning.
- Several lines can be pasted at once: `The sun is a star | true`, or `Sydney | liar`. Without an addition, an item fits.
- **Fine-tuning**: times, points, strikes and "nothing left", for each round or inherited from the game. Only what the kind of round uses is shown.

## 6. Views

- **Main space**: the question or item in large type, with the picture next to it. Above it, the statement. The number of the question is shown for rapid fire, but not for "Who's a liar?". For Higher Lower, both items next to each other.
- **Center between the players**: both buttons, or the buzzer. The time runs down as a bar, as seconds are hard to follow at this speed.
- **Tiles**: who has answered, strikes, who is out, and who was right or wrong as soon as it is revealed.
- **Host**: the current question with its answer, the next one for reading it aloud, and the buttons start, pause, continue, reveal and end the round.
- **Automatic rules** explain only the kinds that occur in the game.

---

## 7. Proposed implementation

### 7.1 File format

`formatVersion` is raised by one, [without conversions](features7.md#52-file-format).

```json
{
    "name": "Quick, quick",
    "winCondition": { "type": "firstToReach", "value": 5 },
    "inheritance": {
        "rapid": {
            "seconds": 5,
            "revealSeconds": 2,
            "answering": "immediately",
            "strikes": 1,
            "nothingLeft": "nobody",
            "points": 1
        },
        "liar": {
            "seconds": 10,
            "points": { "correct": 1, "wrongEffect": "others", "wrong": 1 }
        },
        "higherLower": { "strikes": 1, "nothingLeft": "nobody", "points": 1 }
    },
    "defaults": { "kind": "rapid" },
    "pool": {
        "rapidQuestions": [
            { "text": "The sun is a star", "answer": true },
            { "text": "Sharks are mammals", "answer": false }
        ]
    },
    "rounds": [
        { "kind": "rapid", "questions": [], "end": { "type": "pool" } },
        {
            "kind": "rapid",
            "questions": [{ "text": "Penguins can fly", "image": "penguin.png", "answer": false }],
            "end": { "type": "pool", "max": 5 }
        },
        {
            "kind": "rapid",
            "strikes": 3,
            "questions": [{ "text": "Spiders are insects", "answer": false }],
            "end": { "type": "round" }
        },
        {
            "kind": "liar",
            "statement": "I am a capital city",
            "items": [{ "text": "Paris" }, { "text": "Sydney", "liar": true }]
        },
        {
            "kind": "higherLower",
            "question": "Which country has more inhabitants?",
            "unitType": "custom",
            "unit": "Inhabitants",
            "higherLabel": "More",
            "lowerLabel": "Fewer",
            "items": [
                { "text": "France", "value": 68000000 },
                { "text": "Italy", "value": 59000000 },
                { "text": "Spain", "value": 48000000 }
            ]
        }
    ]
}
```

- Everything in `inheritance` can also be in a round, and is inherited if it is missing. `revealSeconds` only exists for `rapid`.
- `end` is `round` or `pool`, with `max` for a limited number.

**The `pool`**: your suggestion is better than a list at the top level, so it is used here:

- One place with a fixed name makes it clear in every type of game that this is used by several rounds, and not a round itself.
- More lists can be added later without new fields at the top level, e.g. items for Higher Lower.
- Its content is defined by the type of the game, as for `inheritance`. The app itself only knows that it exists, e.g. for the page in the Creator.
- Two changes: the name is `rapidQuestions` instead of `rapid-questions`, as all other fields are written this way. And it only exists if a game has something in it, so that the existing game does not get an empty one.
- It is a pool **per game**. Sharing one between several games of a battle would need a place in the _battle.json_, and a position that is remembered across games. This is not included.

### 7.2 Code

- A new folder `src/games/quick-succession/`, and one line in `registry.ts`.
- **The succession is one logic for `rapid` and `liar`**: ready, countdown, item, pause. What follows an item is different: an automatic reveal, or nothing unless someone has buzzed. The app already wakes up a round when something is due (`nextEventAt`). `higherLower` only shares items, answers and strikes with it, as the host sets the pace.
- **Strikes**, the timer and everything else that is needed by several games come from the [common parts](features9.md#62-code). If this game is built first, they have to be moved here.
- **Position in the pool**: with `moduleStateAfter`, which exists for such cases but has not been used so far. It is part of the progress file.
- **Skipping rounds is new**: `GameLogic` gets an optional function that says whether a round can be played with what is left. `HostSession` skips all others when moving on, and ends the game if there are none. The number of rounds that is shown and the end of `bestOf` must consider this as well.
- Events for the [log](features7.md#3-log): question with its result, strike given or taken back, out, buzz right or wrong, paused, pool used up.

Details that are easily missed:

- **Pictures have to be loaded in advance**, at least those of the next item. Otherwise, slower computers have less time.
- The next question must not be sent to players before it is their time, and the right answer only with the reveal. For Higher Lower, this applies to the value.
- **Who's a liar**: the number of items must not be sent to players, neither directly nor by a list whose length gives it away. The same applies to whether an item without a buzz was a liar, until the list is shown.
- After a buzz, the remaining time is saved and continues from there. It must not start again.
- The countdown and the time are calculated from the clock of the host, as for the timer. Players with a delayed connection see the end a little later, which is what the half second is for.
- Changing between questions quickly must not trigger a buzz or answer twice. Holding a key counts only once.
- The arrow keys must not scroll the page or move the focus during a question.
- The maximum number of points of a round with "Who's a liar?" depends on the number of liars and fitting items, and decides when `bestOf` ends and who has match point.

### 7.3 Order

1. The game with its succession and pause, and **Who's a liar?**, which needs nothing new outside of the game
2. **Rapid fire** with strikes, own questions, the pool, and skipping rounds
3. **Higher Lower**

## 8. Decisions

1. Rapid fire, "Who's a liar?" and Higher Lower are kinds of rounds in one new game.
2. Rapid fire: 5 seconds, true or false, and the last one standing wins the round.
3. Rapid fire and Higher Lower have 1 to 3 strikes. Only if all remaining players would be out at the same time, nobody gets a strike.
4. If nothing is left, nobody gets points by default. Alternatively, everyone who is left, or whoever has the fewest strikes. Then the next round follows.
5. Rapid fire: answers count immediately, or can be changed until the time is up.
6. Rapid fire: a pool of questions for the game, own questions for each round, and three ways of ending.
7. If the pool is used up, rounds that only consist of it are skipped. Questions never repeat.
8. Who's a liar: a buzz halts the round until the host has revealed the item and continues. A point for a correct buzz. On a wrong one, the opponents get one.
9. Who's a liar: items without a buzz are only revealed at the end, in a list shown by the host. Players see neither the number of items nor of liars.
10. Higher Lower: everyone at the same time, with login, and without a timer by default.
11. The host starts every round with a button and a countdown (Rapid fire, Who's a liar).
12. A pause begins after the current question, and also by itself if someone disconnects.
13. Questions have no explanation.
14. Rapid fire: "Immediately" is the default way of answering ([2](#2-rapid-fire)).
15. Higher Lower: the right item moves to the left, so each one is compared with the one before ([4.1](#41-playing)).
16. Higher Lower: equal values make both answers correct ([4.1](#41-playing)).
17. Higher Lower: it has no shared list for now, as each list belongs to one question ([4.2](#42-creating)).

## 9. Not included

- Other answers than true and false
- A question list for several games or battles
- Audio or video as a question or item

---

## Original draft

From [features7.md](features7.md#original-draft):

> - Rapid Fire: 5 seconds per questions, answers are only true / false, rapidly one after another. You make a mistake and are out. Last one standing wins the round.
> - Who's a liar?: In one round 10 or so values are shown after another, each for around 10 seconds. A statement is given, e.g. "I am a capitol city". Players have to buzz when the given item does not fulfill the statement. Then they get a point. On a wrongful buzz the opponents get points.

From the feedback:

> - Rapid Fire: In case all players error it just continues as you said. In case of no more questions: We move on to the next round. (It might be good to have the option to just define one list and continue from there, instead of researching 40 or so questions and only getting to the first 5.)

From the comments in [features8.md](features8.md):

> Another game in my mind, but I do not know where it could fit, or whether it should be its own game: Higher Lower Game
>
> You probably are aware of the viral internet craze of this game and how it works (https://www.higherlowergame.com/).
>
> Two options, you click higher or lower, than the last option is replaced by a new one and you have to click higher or lower again.
>
> We are playing it similar: Both players play at the same time, the question (two things) are shown and players just click "higher" or "lower" and log in. First to make a mistake is out, last one gets a point.
>
> By default, this game is not played on a timer and the players can take their time - as long as the hosts lets them.
