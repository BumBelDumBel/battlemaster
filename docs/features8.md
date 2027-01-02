# Features & Improvements 8: New answer types

Six new answer types for the existing game. Extends [simple-question-answer.md](spec/simple-question-answer.md) and [file-formats.md](spec/file-formats.md).

**Do not commit this file.** Nothing in here is implemented yet.

| Answer type | Name in the Creator     | How players answer                                        | Who gets points                                       |
| ----------- | ----------------------- | --------------------------------------------------------- | ----------------------------------------------------- |
| `imagePin`  | Pin on an image         | Everyone places a pin on a picture                        | Like `map`                                            |
| `order`     | Put in order            | Everyone sorts up to 8 items                              | Whoever is right, has the most right, or per position |
| `nameMany`  | Name as many as you can | Everyone types as many answers as possible                | Whoever has the most, by rank, or per answer          |
| `field`     | Field                   | Everyone answers many small questions in a grid           | Whoever has the most, by rank, or per answer          |
| `hints`     | Hints                   | First to buzz says the answer, hint after hint            | The earlier, the more points                          |
| `tolerance` | Tolerance               | First to buzz says a number, which has to be close enough | Whoever is within the tolerance                       |

The first four are **login types**, the last two are **buzzer types**. Everything that is not mentioned here works as for the others: timer, inheritance, logging in, freeing, reopening, media, media of the answer, and editing several rounds.

All types can be mixed freely within a game. The Creator does not recommend or forbid combinations.

## 1. Pin on an image

"Where is the mistake?", "Where is the appendix?", or a city map.

### 1.1 Playing

- The picture takes the main space, as a map does. Media of the question are in the narrow column next to it.
- Players place one pin with a click and can move it until they log in, also with the arrow keys. Everyone can zoom in with the mouse wheel up to 8 times and move the picture, only for themselves. "Reset view" is at the same place as [for maps](features7.md#16-buttons).
- Revealing pins and the solution works as for maps: pins in the color of the avatar with the name, the solution, a line from each pin to it, and the distance above the avatars.
- Distances are measured in the picture, and shown in **percent of its longer side**. A hit has the distance 0.

### 1.2 Creating

- One picture is needed. It is separate from the media of the question, and has no effects.
- The solution is a **point**, a **circle**, or an **area** with one or several drawn outlines. They are set and edited like on a map, only without search and coordinates. The name is optional.
- If the picture is replaced, the solution keeps its relative position, and the Creator warns that it has to be checked.
- The warning for [tiny solutions](features7.md#14-tiny-solutions) also applies here, including "Use as a point".
- **Rounds from media**: every chosen picture becomes the picture of a round. The solution is still missing then.

**Solution picture** (optional): a second picture that appears with the solution, e.g. the bones drawn into a body.

- It is drawn **on top of the original**, with the same size. So a transparent PNG with only the additions works, as well as a complete picture.
- After the solution was revealed, everyone can switch between both with a button, only for themselves. It starts with the solution picture. Pins, lines and the solution stay visible in both.
- The Creator shows it in the preview with the same switch. It warns if the proportions of both pictures differ, as the second one is stretched then.

### 1.3 Points

Strategy, points for the closest pin and bonus for a hit, as for `map`. For questions that only have right or wrong, the points for the closest are set to 0 and the bonus to 1. A hint in the Creator explains this, for maps as well.

## 2. Put in order

"Sort these films by their release."

### 2.1 Playing

- 3 to 8 items, each with a text, a picture, or both. All players start with the same mixed order, which is never the solution.
- Players drag the items, or move them with the arrow keys. Labels at both ends say which end is which, e.g. "oldest" and "newest".
- The start order **counts as an answer**. Whoever does nothing has answered with it when answering is closed.
- Each item has a letter in the mixed order.

**Table**: as soon as answering is closed, the items make room for a table. Each row is a place in the order, and each player has a column with their color and name:

| Anna | Ben | Solution | Item    | Value |
| ---- | --- | -------- | ------- | ----- |
| A    | D   | D        | Movie 1 | 2012  |
| D    | A   | A        | Movie 3 | 2009  |
| B    | B   | C        | Movie 2 | 2008  |
| C    | C   | B        | Movie 4 | 2006  |

1. First, the columns are covered. The host reveals the **players** one by one or all at once, as for the other login types.
2. Then the host reveals the **rows** one by one, in any order, or all at once. Solution, item and value are empty until then. In a revealed row, the letters of all players are marked as right or wrong, with a color and a symbol.
3. With the last row, the round is finished and the points are given.

- Below the table is the mixed list with the letters, so that everyone can look up what a letter stands for.
- The table replaces the answers above the avatars. With more than 6 players, the columns only show the avatar.
- As soon as the first row is revealed, answering cannot be reopened anymore.

### 2.2 Creating

- The items are entered in the **correct order**, and can be dragged.
- Optional for each item: a **value** as text, only shown with the solution.
- The labels of both ends are optional, but recommended, as the question would otherwise have to explain the direction.
- Two items with the same place are not possible. The Creator refuses identical items.

### 2.3 Points

| Mode                  | Points                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| All correct (default) | 1 for everyone whose order is completely right                                                            |
| Most correct          | 1 for whoever has the most items in the right place. If several have the same number, all of them get it. |
| Per correct position  | 1 for every item that is exactly where it belongs                                                         |

Whoever has no item in the right place gets nothing, in all modes. The app knows who is right, so the host does not have to confirm anything.

## 3. Name as many as you can

"All countries that start with K."

### 3.1 Playing

- The question is shown, and the host explains it: "And now we are looking for car manufacturers from Japan. Let's go!" Then the host **starts the timer**, and only now can players type. See [3.4](#34-timer) for the other options.
- Players type an answer and press Enter. It appears in their own list, and the field is empty again. They can remove answers as long as answering is open. An answer they already have is refused with a short hint.
- **With a timer, there is no login button.** Whatever is in the list at the end counts. Without a timer, players log in as usual.
- Above every player is the **number of answers** they have entered, visible to everyone. Every new one has a short animation. Nobody sees what it is, or whether it is right.
- The host sees all lists live, with the number of recognized answers.
- When answering is closed, the text that is still in the field counts as well, except in the modes "Risky" and "Full" ([3.3](#33-points)). An unfinished word would cost points there.
- At most 100 answers per player.

**Judging**, after answering was closed. There is no time limit:

1. The app compares every answer with the list. It ignores upper and lower case, accents, spaces, hyphens and punctuation. Typing errors are not recognized.
2. The host sees everything that was not recognized, each text only once even if several players have typed it. Each can be assigned to an entry of the list, or accepted as an additional correct answer. Everything else is wrong. To look something up, the host uses their own browser, and can copy the text with a click.
3. Two answers of a player that belong to the same entry only count once.
4. The host reveals the lists of players one by one. Above the avatar is the number of correct answers, and wrong ones are marked.
5. The solution shows the whole list, and who has found which entry.

The host can change every decision until the solution is revealed.

### 3.2 Creating

- A list of up to 200 correct answers. Several can be pasted at once, one per line.
- Other spellings are separated by `|`: `Ivory Coast | Côte d'Ivoire`. The first one is shown.
- Two entries with the same spelling are an error.
- **"The list is complete"** is on by default. If it is off, e.g. for "Films that start with K", the list may even be empty. The host then gets the hint that answers might be right although they are not in the list, and the solution is called "Examples".

### 3.3 Points

| Mode               | Points                                                                                           | Wrong answers                                                |
| ------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| The most (default) | 1 for whoever has the most correct answers. If several have the same number, all of them get it. | no effect                                                    |
| By rank            | As for estimations: with X players, the best one gets X - 1, the second one X - 2, etc.          | no effect                                                    |
| Per answer         | 1 for every correct answer                                                                       | no effect                                                    |
| Risky              | 1 for every correct answer                                                                       | a single one, and the player gets **0 points** in this round |
| Full               | 1 for every correct answer                                                                       | -1 for each of them                                          |

- Whoever has no correct answer gets nothing, in all modes.
- In the mode "Full", the result of a round is at least 0. Nobody loses points they had before.
- In "Risky" and "Full", players see a reminder above the field that wrong answers cost something.

### 3.4 Timer

The round has a timer by default, with 60 seconds.

| Start                 | Meaning                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------- |
| By the host (default) | Answering is **locked** until the host starts it. So nobody can type during the explanation. |
| With the round        | Answering and the timer start immediately                                                    |
| No timer              | Players log in, and the host closes answering                                                |

- At the end of the timer, answering is closed by itself, as with auto-login today.
- "With the round" is also useful for the other login types, so they get it as an additional start. The locked start only exists here and for the [field](#4-field).
- The lengths **90, 120 and 180 seconds** are added for all timers.

## 4. Field

"Whose logo is that?" A grid shows 16 logos, and everyone names as many as possible before the time is up.

### 4.1 Playing

- The question is at the top, and below it the grid. Each cell has a text, a picture, or both, and a small field for the answer. A video or audio is not possible in a cell.
- The timer works as in [3.4](#34-timer), with 120 seconds by default. Until the host starts it, the **cells are covered**, as players could already think about them otherwise.
- **Enlarging**: a click on a picture makes the cell large, only for that player, with its answer field below. Tab and Shift+Tab go to the next and previous cell, in the grid as well as enlarged. Enter also goes to the next one. Escape leads back to the grid.
- Answers can be changed at any time until the end. With a timer, there is no login button, and whatever is in the fields counts. Empty fields are not wrong, just not answered.
- Above every player is the number of cells they have filled, visible to everyone.

**Revealing**, after answering was closed:

1. The host reveals **one cell after another**, in any order, with a click on the cell or the button "Next".
2. The cell becomes large for everyone, with its solution and the media that belong to it. The answers of the players appear above their avatars, marked as right or wrong. Closing it shows the grid again, where revealed cells have their solution.
3. The app judges every answer, in the same way as in [3.1](#31-playing). The host sees this in advance and can **correct it** for every player. A corrected text applies to everyone who has typed the same in this cell.
4. When all cells are revealed, the host sees the number of correct answers per player and finishes the round. Until then, corrections are still possible. "Reveal all" is there for the rest.

### 4.2 Creating

- 2 to 30 cells, and 2 to 8 **columns**. The last row does not have to be full and is centered, e.g. 4 - 4 - 2.
- Each cell has a text, a picture, or both, and a **solution as text**, which is needed for judging. Other spellings are separated by `|`. Optional: pictures, videos and audios that are shown with the solution, as in [Media of the answer](spec/simple-question-answer.md#media-of-the-answer).
- "Add pictures" creates a cell for each chosen file, with the name of the file as its solution. Texts can be pasted, one cell per line: `France | Paris`. Everything after the first `|` are spellings of the solution.
- Cells can be reordered by dragging. The preview shows the grid as players see it, and warns if the cells get too small to recognize anything.

### 4.3 Points

| Mode               | Points                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| The most (default) | 1 for whoever has the most correct answers. If several have the same number, all of them get it. |
| By rank            | As for estimations: with X players, the best one gets X - 1, the second one X - 2, etc.          |
| Per answer         | 1 for every correct answer                                                                       |

Whoever has no correct answer gets nothing. Wrong answers have no consequence.

## 5. Hints and tolerance: common rules

Both are buzzer rounds that go on **step by step**: the next hint, or the next tolerance.

- The next step comes automatically after some seconds, or when the host clicks. Both have a **default time**: 10 seconds for hints, 5 seconds for tolerance. It can be set from 1 to 60 seconds, for each round or inherited from the game, or switched off.
- The host can switch between both during the round, and also go on early.
- A buzz stops the steps. After a wrong answer, the time for the current step starts from the beginning, so that everyone can think about it.
- A video or audio of the question does not influence the steps.
- What counts is the step at the moment **the host receives the buzz**. If the next step comes while a buzz is still on its way, the buzz stays valid, and counts for the new step.
- The timer after a buzz works as for `buzzer`.

**After a wrong answer**, a setting decides how it goes on. These are all options of a normal buzzer, plus the waiting for the next step:

| Setting             | Meaning                                                                                               |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| Right away          | Buzzers open again for everyone                                                                       |
| After the next step | The player has to wait until the next hint or tolerance. After the last step, this means not anymore. |
| Not anymore         | The player is out for this round                                                                      |
| Round ends          | The solution is shown, and nobody gets the points for a correct answer                                |

A second setting decides about the **points** for a wrong answer, as for `buzzer`: nothing happens, the player loses points, or all others get points. Both can be combined freely, for example:

- buzz as often as you want, but every mistake costs points
- buzz once and never again, without losing anything
- buzz once, and a mistake costs points and ends the round

- As today, the host can ban and allow players at any time, and ends the round if nobody can or wants to answer.

## 6. Hints

A game, character, film or something else is searched, and the hints get easier and easier.

- 2 to 20 hints, each with a text, a picture, or both. 10 empty ones are the default. The first one is shown when the round starts, together with the question ("Which game is this?").
- **Points**: the number of hints that are still hidden, plus one. With 10 hints, the first one gives 10 points and the last one 1. Everyone sees how many points are possible at the moment.
- Hints stay visible. With the solution, the hints that were not needed are shown as well, in gray instead of white. So everyone can see what would have come, and where the round has ended.
- The host sees all hints from the beginning, with the next one highlighted.

| Setting      | Default                        |
| ------------ | ------------------------------ |
| Next hint    | automatically after 10 seconds |
| Wrong answer | all others get 1 point         |
| Buzz again   | after the next hint            |

## 7. Tolerance

"When was the first email sent?" Nobody knows it exactly, but the tolerance grows: 0, 1, 2, 3, 5, 10, 15 years.

### 7.1 Playing

1. The question is shown with the tolerance of the first step. Players can buzz right away.
2. The host starts the growth after reading the question aloud. Everyone sees the current tolerance in large type ("± 3 years"), the following steps, and the time until the next one.
3. Whoever buzzes says a number. The host types it in and checks it. Until then, only the host sees what was typed.
4. The app decides: within the tolerance, the player gets the point and the round is finished. The border itself still counts. Otherwise, the guess stays visible for everyone, without saying whether it was too high or too low.
5. After the last step, the tolerance stays, until someone buzzes or the host ends the round.

- If a player says nothing useful, the host marks the answer as wrong without a number.
- The host sees the solution and the accepted range from the beginning, e.g. "1968 to 1974".
- With the solution, everyone sees how far each guess was off.

### 7.2 Creating

- The answer is a number with a unit, as for `estimation`. The unit is always the one of the solution, as the number is spoken. Players see it from the beginning. Complete dates are not possible, but years are.
- **Steps**: a list of 1 to 20 growing numbers. The default is 0, 1, 2, 3, 5, 10, 15.
- **"Suggest"** fills it with 0, 1, 2, 3, 5, 10 and 15 percent of the solution, rounded to simple numbers. This fits heights or inhabitants, but not years.

| Setting       | Default                                 |
| ------------- | --------------------------------------- |
| Growth starts | by the host. Or with the round.         |
| Next step     | automatically after 5 seconds           |
| Points        | 1, no matter how large the tolerance is |
| Wrong answer  | all others get 1 point                  |
| Buzz again    | not anymore                             |

### 7.3 New unit "Year"

Numbers are always grouped by thousands, so a year is currently shown as "1 971". For estimations, this is a known detail. Tolerance and [Sort](features9.md#2-sort) use years far more often, so there is a new unit type **"Year"**: a whole number without grouping, negative for years before Christ. It is also available for estimations.

---

## 8. Proposed implementation

### 8.1 File format

`formatVersion` is raised by one, [without conversions](features7.md#52-file-format).

```json
[
    {
        "answerType": { "type": "imagePin", "image": "city.png", "solutionImage": "city-solved.png" },
        "answer": { "type": "point", "x": 0.42, "y": 0.61, "radius": 0.05, "name": "Town hall" }
    },
    {
        "answerType": {
            "type": "order",
            "items": [
                { "text": "Alien", "detail": "1979" },
                { "text": "Jaws 3-D", "image": "jaws.png", "detail": "1983" },
                { "text": "Speed", "detail": "1994" }
            ],
            "startLabel": "oldest",
            "endLabel": "newest"
        }
    },
    {
        "answerType": {
            "type": "nameMany",
            "isComplete": true,
            "points": { "strategy": "risky", "correct": 1 },
            "timer": { "start": "host", "seconds": 60 }
        },
        "answer": ["Kazakhstan", "Kenya", "Kyrgyzstan | Kirghizia"]
    },
    {
        "answerType": {
            "type": "field",
            "columns": 4,
            "cells": [
                {
                    "image": "logo1.png",
                    "answer": "Volkswagen | VW",
                    "answerMedia": [{ "type": "audio", "value": "jingle.mp3" }]
                },
                { "text": "France", "answer": "Paris" }
            ]
        }
    },
    {
        "answerType": {
            "type": "hints",
            "hints": [{ "text": "It was released in 1998." }, { "image": "sword.png" }],
            "stepSeconds": 10,
            "buzzAgain": "nextStep"
        },
        "answer": "Ocarina of Time"
    },
    {
        "answerType": {
            "type": "tolerance",
            "unitType": "year",
            "steps": [0, 1, 2, 3, 5, 10, 15],
            "stepSeconds": 5,
            "start": "manual",
            "buzzAgain": "never"
        },
        "answer": 1971
    }
]
```

- Positions in a picture are numbers from 0 to 1 of its width and height, the radius is one of its longer side. So the size of the file does not matter.
- `stepSeconds` is `null` if only the host goes on, and inherited if it is missing.
- `buzzAgain` is `now`, `nextStep`, `never` or `endRound`.
- `strategy` in `points` is `all`, `most` or `each` for `order`, `most`, `ranked`, `each`, `risky` or `full` for `nameMany`, and `most`, `ranked` or `each` for `field`.
- `start` in `timer` gets the new values `host` (locked until then, only `nameMany` and `field`) and `round`. `none` is for no timer.
- `points` and `timer` can be inherited like all others. Hints have no `correct` in `points`, as it results from the number of hints.

### 8.2 Code

| Where                                  | Change                                                                                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `logic/schema.ts`, `logic/settings.ts` | New answer types with their points and timers                                                                                                                       |
| `logic/round.ts`                       | Steps, guesses typed by the host, assignments of answers, revealing rows and cells, locked start. The file is already long, so each of them gets a file of its own. |
| `logic/judging.ts`                     | Judging and the limits of points, which the end of `bestOf` and match point depend on                                                                               |
| `domain/geo/flat.ts` (new)             | Distance and "inside" on a flat picture. The existing functions calculate on a globe.                                                                               |
| `domain/steps.ts` (new)                | Steps with time: current one, next one, stopped or running                                                                                                          |
| `domain/texts/matching.ts` (new)       | Comparing texts without accents etc., and finding the entry of a list. For `nameMany`, `field` and [List](features9.md#3-list).                                     |
| `domain/numbers/units.ts`              | Unit type "Year"                                                                                                                                                    |
| `widgets/ImageMap/` (new)              | Picture with zoom, pins, outlines and a second picture on top. The map library is not suitable, as it only knows places on earth and needs WebGL 2.                 |
| `widgets/ItemCard` (new)               | A text, a picture, or both. Also used by [features9.md](features9.md) and [features10.md](features10.md).                                                           |
| `ui/`                                  | An answer field, a host view and an editor for each type, icon and color, and the automatic rules                                                                   |

Details that are easily missed:

- The start order of "Put in order" is the draft of every player from the beginning, also of those who are not connected.
- **Locked start**: an answer that arrives before the start is ignored, and the contents of the cells are not sent to players before. The pictures are loaded in advance, so that nobody has less time.
- The numbers above the players are sent to everyone, but not the texts.
- Today, a whole answer is either right or wrong. `order`, `nameMany` and `field` need a result for each part of it, and the host corrects parts.
- With "Risky", the host has to judge all unknown answers before the lists are revealed. Otherwise, the result of a player could still drop to 0 after it was shown.
- Tab is used by the browser to go through all buttons. Within the grid, it must only stop at the answer fields.
- The order at the start and the assignment of letters must be the same for everyone, and also after reconnecting. It is therefore calculated from the contents of the items.
- A logged in answer currently has one text of at most 200 characters. `nameMany` and `field` need a list, and the answers that players send while typing become larger. Only the changed list of that player is sent, and only to the host.
- The number of a tolerance guess comes from the host. It is the first time that the host enters something during a round, so the space bar and Enter must not trigger anything else.
- Pictures of items and hints have to be part of the used files, otherwise they are removed when saving.
- With "right away" or "after the next step" and points for others, a player can get points several times in a round. The limits have to consider this. They also have no fixed maximum if the list of `nameMany` is not complete.

### 8.3 Order

Each step can be a separate pull request.

1. **Tolerance** with the steps and the unit "Year"
2. **Hints**, which reuse the steps
3. **Put in order** with its table
4. **Pin on an image** with the solution picture
5. **Name as many as you can** with the locked start, comparing texts, and judging
6. **Field**, which reuses all of this

## 9. Decisions

1. These six types are built.
2. Pin on an image: a solution picture can be drawn on top, and everyone can switch between both.
3. Put in order: the start order is an answer, a table shows the result row by row, and "most correct" is a third way of giving points.
4. Name as many as you can: with a timer by default, which the host starts. Everyone sees the number of answers, but not whether they are right. Wrong ones only matter with "Risky" and "Full".
5. Name as many as you can: no search button, the host looks things up in their own browser.
6. Field: the grid is revealed cell by cell, and the host can correct wrong judgements.
7. Tolerance (without "Poker"): players say their guess, and the host types it. The host starts the growth, and wrong guesses stay visible without "too high" or "too low".
8. Hints and tolerance: the consequence of a wrong answer is a setting, by default the opponents get a point each. All options of a normal buzzer exist.
9. Hints go on after 10 seconds, tolerance after 5, both can be changed.
10. Buzz again: after the next hint, and not anymore for tolerance, both as a default.
11. The new unit "Year".
12. **No "click a country"**: a map with a country as area, 0 points for the closest pin and a bonus of 1 already does this.
13. **No drawing**: answers should be clearly right or wrong, and not a matter of taste.
14. **No betting** for now, as it turns the whole point system upside down.
15. Put in order: the host first reveals the columns of the players, and then the rows ([2.1](#21-playing)).
16. Answering is locked until the host starts the timer, and the cells of a field are covered until then ([3.4](#34-timer), [4.1](#41-playing)).
17. The unfinished text in the field also does not count in the mode "Full", not only in "Risky" ([3.1](#31-playing)).
18. Field: "Risky" and "Full" do not exist there ([4.3](#43-points)).
19. Field: 2 to 30 cells in up to 8 columns, and 120 seconds ([4.2](#42-creating)).

## 10. Not included

- Several pins per player, or effects for the picture of a pin
- Audio as a hint or item
- Recognizing typing errors
- **Quiz poker**, as an idea for later: a question with an estimation, hints one after another, and rounds of betting with chips in between. It would be a game of its own, where the chips are the round points, so that the point system of all others stays as it is.

The Higher Lower game is a kind of round in [features10.md](features10.md#4-higher-lower).

---

## Original draft

From [features7.md](features7.md#original-draft):

> - 10 Hints: A Game / Character / Show / Movie or else is searched. Game has 10 hints, that are progressively revealed. The earlier you buzzer, the more points you get (first hint = 10 points, ..., last hint = 1 point).
> - Tolerance Poker: Participants are given a question, where the generally do not know the answer exactly, but might have a reasonable guess as to what it is. After asking the question each 5 seconds the tolerance for getting the question right is increased. The players have to buzzer and make a guess that is within the bounds of the given tolerance. Example: "When did X happen?" Tolerance increases from 0 years -> 1 -> 2 -> 3 -> 5 -> 10 -> 15 ... Players guess has to be within RESULT +-TOLERANCE to be awarded a point.

From the feedback:

> - New answer types for this game: Place pin on image, put in order, Name as many as you can, 10 hints and tolerance poker
> - I decide **against** these answer types: Click a country (we can already do that with the map, just set closest player to 0 and bonus to 1 and set the country up as an area. It's a pin instead of just selecting a country, but I don't think that matters.), Drawing (not really applicable for this type of app, should be hard right or hard false, not a preference thing)
> - As for betting, sounds like an interesting concept, but it turns our pointing system completely on its head. So I wouldn't consider it for now. But implementing something like quizpoker does sound enticing later on.

From the comments in this file (shortened to the new types):

> Another answer type I just thought of that would fit here: Field
>
> A grid is given of questions (in most cases just pictures) with a question at the top. Players have to fill in one answer for each of the questions, running against a timer.
>
> Example for clarification: Whose logo is that? The 4x4 grid then contains images of 16 logos and players have to put in an answer for as many as they can. Expect no video or audio to be in the questions, but text may be (e.g. capitols are given and countries are searched).
>
> Grid size should be selectable, does not necessarily have to be a perfect fit (so e.g. 10 answers are OK in a 4 - 4 - 2 layout).
>
> Players need to have an option to enlarge picture as always, the correct answer field is automatically shown in the bottom. They can move with tab and shift-tab through the entries in fullscreen mode, or go back at any time.
>
> Answer are shown field-by-field, at the discretion of the host. Solutions can contain audio, video, images per field. Text is required as this is the basis of what is to be judged on. Host can - as always - correct wrongly judged entries.
>
> Points are awarded via the usual strategies: Most right per gets a point. By closeness, i.e. first player gets X game points, second X - 1 game points, and so on ... Directly: You get game points awarded per correct answer.
