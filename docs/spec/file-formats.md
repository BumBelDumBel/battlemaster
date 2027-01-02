# File formats

Part of the [Battlemaster spec](../../SPEC.md).

## The .battle file
```text
[name].battle
    battle.json
    skin.css
    assets/
        logo.jpeg
        background.png
    0/
        game.json
        skin.css
        assets/
            image.png
            video.mp4
            audio.ogg
    1/
        ...
```

The *[name].battle* file is essentially a renamed (and compressed) zip file containing
- a *battle.json*, which lists all games and other battle setup things.
- a *skin.css* (optional), the skin for the battle, see [Skins](#skins).
- an */assets* folder at the root, containing the background image and/or logo, and other files used by the skin.
- folders that are enumerated: */0*, */1*, */2*, */3* ... (coding style starting from 0 for simplicity) for the specific games. The number is the position in the battle. They contain:
  - a *game.json*, which defines a game: name, win condition, and all rounds played (for a quiz that might be the questions and answers, and any images or videos that are embedded).
  - a *skin.css* (optional), the skin for this game, see [Skins](#skins).
  - an */assets* folder containing all assets that are needed for the game to run (audio, video, images, other files), including those of its skin.

General rules:
- All JSON files are UTF-8 encoded.
- Paths to assets are always relative to the *assets* folder next to the JSON file. They must not leave that folder.
- When saving, the Creator renumbers the game folders to match the order, and removes assets that are not used anymore. For this, it treats everything that is referenced in a *skin.css* as used.
- If two imported files have the same name but different content, the Creator renames the second one.
- Files that already are compressed (images, video, audio) are stored in the zip without compressing them again.

### Supported media
| Type | Formats |
| --- | --- |
| Image | png, jpg/jpeg, webp, gif, svg |
| Video | mp4 (H.264 with AAC), webm |
| Audio | mp3, ogg, wav |

The Creator checks when importing whether the browser can play the file. Not every browser supports every format (e.g. ogg in older Safari versions), mp4 and mp3 are the safest choice. There is no size limit, but the Creator warns for files larger than 200 MB.

### The battle.json
```json
{
    "formatVersion": 10,
    "appVersion": "0.1.0",
    "id": "3f0c8f3e-6a56-4c0e-9d0b-5b8a4b7f1c22",
    "lastEdited": "2026-12-24T18:30:00Z",
    "name": "The legendary big brain battle",
    "description": "A big battle containing loads of hard brain-teaser questions, challenging anyone who wants to take the big brain crown.",
    "playersMin": 2,
    "playersMax": 8,
    "winCondition": {
        "type": "firstToReach",
        "value": 6
    },
    "pointAllocation": "constant",
    "assets": {
        "background": "background.png",
        "logo": "logo.jpeg"
    },
    "games": [
        { "gameType": "simple-question-answer" },
        { "gameType": "simple-question-answer" }
    ],
    "tiebreakerCount": 0
}
```

| Field | Explanation |
| --- | --- |
| `formatVersion` | Version of the file format, for the whole .battle file. See [Versions](#versions). |
| `appVersion`, `lastEdited` | Written by the Creator when saving. Only for information. |
| `id` | Created once for a new battle and never changed. |
| `playersMin`, `playersMax` | At least 1, and `playersMin` must not be larger than `playersMax`. A new battle starts with 2 and 8. |
| `winCondition` | `type` is `firstToReach`, `bestOf` or `playAll`. `value` is a whole number from 1 and is left out for `playAll`. See [Win conditions](../../SPEC.md#win-conditions). |
| `pointAllocation` | `constant`: every game gives a single point. `linear`: the first game gives 1 point, the second 2 points, the third 3 points, etc. |
| `assets` | Both entries are optional. |
| `games` | The games in the order they are played. The first entry belongs to folder */0*, the second to */1*, etc. `gameType` decides which game module reads the *game.json*. |
| `tiebreakerCount` | 1 if the last game is the [tiebreaker game](../../SPEC.md#ties), otherwise 0. 0 if it is missing. |

### The game.json
Every *game.json* has the fields `name`, `winCondition` (same structure as in *battle.json*) and `tiebreakerCount`. The latter says how many rounds at the end of the list are [tiebreaker rounds](../../SPEC.md#ties), and is 0 if it is missing. The others are optional:
- `rules` is a text with one rule per line, which replaces the rules of the game type in the intro.
- `showRules` is true if the intro explains the game. Otherwise, it only shows its name.
- `negativePoints` is true if round points can fall below 0.
- `inheritance` contains values for all rounds that do not have their own. Its structure is defined by the game type.
- `assets.background` is the background image during this game.

 Everything else is defined by the game type.

#### game.json for simple-question-answer
```json
{
    "name": "Stars and Quasars",
    "winCondition": {
        "type": "firstToReach",
        "value": 16
    },
    "tiebreakerCount": 1,
    "defaults": {
        "answerType": {
            "type": "buzzer",
            "openAgain": true,
            "bannedAfterWrong": true
        }
    },
    "rounds": [
        {
            "shortName": "Person from Russia",
            "question": [
                {
                    "type": "text",
                    "value": "Which country is this person from?"
                },
                {
                    "type": "image",
                    "value": "person1.jpeg"
                }
            ],
            "answerType": {
                "type": "buzzer",
                "openAgain": true,
                "bannedAfterWrong": false
            },
            "answer": "Russia",
            "answerHint": "also accept USSR",
            "answerMedia": [{ "type": "video", "value": "person1.mp4", "autoStart": true }]
        },
        {
            "question": [
                {
                    "type": "text",
                    "value": "What is the capital of Australia?"
                }
            ],
            "answerType": {
                "type": "input"
            },
            "answer": "Canberra"
        },
        {
            "question": [
                {
                    "type": "text",
                    "value": "How tall is the Burj Khalifa?"
                }
            ],
            "answerType": {
                "type": "estimation",
                "unitType": "length",
                "unit": "meter"
            },
            "answer": 828
        },
        {
            "question": [
                {
                    "type": "text",
                    "value": "How many goals were scored at the 2014 World Cup?"
                }
            ],
            "answerType": {
                "type": "estimation",
                "unitType": "custom",
                "unit": "Goals"
            },
            "answer": 171
        }
    ]
}
```

| Field | Explanation |
| --- | --- |
| `defaults` | Values copied into new rounds by the Creator. Not used when playing. Contains `answerType`, and optionally `question` (only a text), `answer` and `answerHint`. |
| `shortName` | Optional. Only used in the Creator. |
| `question` | At least one part. `type` is `text`, `image`, `video` or `audio`. `value` is the text, or the file name of the asset. Text is plain text, line breaks are kept. |
| `question[].playback` | Optional, for media files. All settings of its kind, see [Media](simple-question-answer.md#media). If it is missing, they are inherited: `{ "coverBefore", "coverOnBuzz" }` for `image`, `{ "autoStart", "coverBefore", "coverStopped" }` for `video`, `{ "autoStart", "stopOnBuzz" }` for `audio`. |
| `question[].animatedPlayback` | Optional, for images. Used instead of `playback` as long as the image has effects, and structured as that of a `video`. |
| `question[].effects` | Optional, for images. A list of up to 12 [effects](simple-question-answer.md#effects-for-images), e.g. `{ "type": "puzzle", "offset": 0, "length": 30, "strength": 100, "curve": 30, "shape": "jigsaw", "pieces": "medium", "outline": true }`. Inherited if it is missing. An empty list means no effects. |
| `question[].seed` | Optional, for images. A whole number for everything random in the effects. Calculated from the name of the file if it is missing. |
| `media` | What media files inherit: an object with `effects` (for all images), and `image`, `animatedImage`, `video` and `audio`, structured as `playback`. All of them are optional, and the standard values are used if they are missing. |
| `answerType` | See [Answer types](simple-question-answer.md#answer-types) for the options. The ones below are optional, if nothing else is mentioned. |
| `answerType.points` | Points of this round, see below. If it is missing, they are inherited. |
| `answerType.timer` | Timer of this round, see below. If it is missing, it is inherited. |
| `inheritance` | For each answer type an object with `points` and `timer`, and for `tolerance` and `hints` also `stepSeconds`, all of them optional. If they are missing, the standard values are used. |
| `answerType.unitType`, `answerType.unit` | Only for `estimation` and `tolerance`, which cannot have a `date`. See [Units](simple-question-answer.md#units) for all values. `unit` is left out for `number` and `year`, and is the label for `custom`. |
| `answerType.allowedUnits` | Only for `estimation`. The units players can choose from: `answerUnit`, `metric`, `imperial`, `all`, or a list of units. `all` if it is missing. |
| `answerType.maxDecimals` | Only for `estimation`. A whole number from 0 to 10, which also applies to `answer`. No limit if it is missing. |
| `answerType.steps` | Only for `tolerance`, required. 1 to 20 growing numbers from 0, in the unit of the answer. |
| `answerType.stepSeconds` | Only for `tolerance` and `hints`. The time until the next step, a whole number from 1 to 60. `null` if only the host goes on. Inherited if it is missing. The standard is 5 for `tolerance` and 10 for `hints`. |
| `answerType.start` | Only for `tolerance`, required. `manual` if the host starts the growth, or `round`. |
| `answerType.buzzAgain` | Only for `tolerance` and `hints`, required. When a player can buzz again after a wrong answer: `now`, `nextStep`, `never` or `endRound`. |
| `answerType.hints` | Only for `hints`, required. 2 to 20 objects with `text`, `image` (a file), or both. |
| `answerType.items` | Only for `order`, required. 3 to 8 objects in the correct order, each with `text`, `image` (a file), or both, and optionally `detail`, a text that is only shown with the solution. |
| `answerType.startLabel`, `answerType.endLabel` | Only for `order`, optional. What the first and the last place mean, e.g. "oldest" and "newest". |
| `answerType.isComplete` | Only for `nameMany`, required. Whether only the answers of the list can be right. Otherwise, the list can be empty. |
| `answerType.columns` | Only for `field`, required: 2 to 8 |
| `answerType.cells` | Only for `field`, required: 2 to 30 cells `{ "text": "France", "image": "france.png", "answer": "Paris \| Paname", "answerMedia": [] }` with at least a text or a picture. `answer` is required, other spellings are separated by `\|`. `answerMedia` is optional, and shown when the cell is revealed. |
| `answerType.options` | Only for `multipleChoice`, required. 2 to 8 objects with `text` and `correct`. |
| `answerType.pick`, `answerType.pickCount` | Only for `multipleChoice`. `pick` is required, and is `one`, `exactly` or `any`. `pickCount` is only used for `exactly`, and is 2 if it is missing. |
| `answerType.shape`, `answerType.borders`, `answerType.look`, `answerType.canMove` | Only for `map`, required. `shape` is `flat` or `globe`, `borders` is `none`, `countries` or `states`, `look` is `basic` or `physical`. |
| `answerType.section` | Only for `map`, required. See [Maps](#maps). |
| `answerType.image`, `answerType.ratio`, `answerType.solutionImage` | Only for `imagePin`. `image` is the file to place pins on, and `ratio` its width divided by its height. Both are needed to play. `solutionImage` is optional, and is drawn on top with the solution. |
| `answer` | A text for `buzzer`, `input` and `hints`, a number for `estimation` and `tolerance`, which is whole for a `year`. A date is written as `2026-12-24`, a color as `#1A2B3C`, and `yesNo` has `yes` or `no`. A list of texts for `multibuzzer`, with at least one that is not empty, and for `nameMany`, with up to 200, where other spellings are separated by `\|`. Never there for `multipleChoice`, `order` and `field`. A place for `map`, see [Maps](#maps), and a spot for `imagePin`, see [Pictures](#pictures). |
| `answerHint` | Optional. Only shown to the host, contains more info about the answer if it is a bit more complicated. |
| `answerMedia` | Optional. Media files that are shown with the solution, each with `type` (`image`, `video` or `audio`) and `value` as in `question`. Videos and audios can have `autoStart`, which is false if it is missing. See [Media of the answer](simple-question-answer.md#media-of-the-answer). |

Points and timers have a different structure for each answer type:

| Answer type | `points` | `timer` |
| --- | --- | --- |
| `buzzer`, `multibuzzer` | `{ "correct": 1, "wrongEffect": "none", "wrong": 1 }`, with `none`, `lose` or `others` | `{ "start": "manual", "seconds": 5 }`, with `manual` or `buzz` |
| `tolerance` | `{ "correct": 1, "wrongEffect": "others", "wrong": 1 }` | the same |
| `hints` | `{ "wrongEffect": "others", "wrong": 1 }`, as a correct answer is worth as many points as hints are hidden, plus one | the same |
| `input`, `yesNo`, `multipleChoice` | `{ "correct": 1 }` | `{ "start": "manual", "seconds": 30, "autoLogin": true }`, with `manual`, `round`, `first` or `last` |
| `estimation`, `color`, `map`, `imagePin` | `{ "strategy": "closest", "closest": 1, "bonus": 0 }`, with `closest` or `ranked` | the same |
| `order` | `{ "strategy": "all", "correct": 1 }`, with `all`, `most` or `each` | the same |
| `nameMany` | `{ "strategy": "most", "correct": 1 }`, with `most`, `ranked`, `each`, `risky` or `full` | `{ "start": "host", "seconds": 60 }`, with `host`, `round` or `none` |
| `field` | `{ "strategy": "most", "correct": 1 }`, with `most`, `ranked` or `each` | `{ "start": "host", "seconds": 120 }`, with `host`, `round` or `none` |

These are also the standard values. Points are whole numbers from 0 to 100, and `seconds` is 5, 10, 15, 20, 30, 60, 90, 120 or 180.

##### Maps
```json
{
    "question": [{ "type": "text", "value": "Where is Petra?" }],
    "answerType": {
        "type": "map",
        "shape": "flat",
        "section": { "type": "preset", "name": "world" },
        "borders": "countries",
        "look": "basic",
        "canMove": true
    },
    "answer": { "type": "point", "lat": 30.3285, "lng": 35.4444, "radius": 50, "name": "Petra", "source": "osm" }
}
```

- `section` is one of these:
  - `{ "type": "preset", "name" }` with `world`, `europe`, `africa`, `northAmerica`, `centralAmerica`, `southAmerica`, `asia`, `westAsia`, `centralAsia`, `southAsia`, `eastAsia`, `southeastAsia` or `oceania`
  - `{ "type": "bounds", "west", "south", "east", "north" }` in degrees. If it crosses the date line, `east` is larger than 180.
  - `{ "type": "countries", "codes": ["BEL", "NLD", "LUX"], "mainland": true }` with one or more codes of Natural Earth, which are mostly the ones of ISO 3166 with three letters. `mainland` leaves out everything far away from the largest part of each country, and is missing if it is off.
- `answer` is a point as above, or `{ "type": "area", "polygons" }`. The polygons are structured as in GeoJSON (MultiPolygon, longitude first), and also have `name` and `source`.
- `radius` in kilometers, `name` and `source` are optional. `source` is `osm` if the place is from OpenStreetMap. The app then shows its credit with the solution. Such outlines are subject to the ODbL.
- The Creator simplifies outlines to about 2 000 corners, and adds corners to long edges, so that they are the same line on the globe and on the flat map.

##### Pictures
The answer of an `imagePin` is a point or an area:

```json
{ "type": "point", "x": 0.42, "y": 0.31, "radius": 0.05, "name": "Tower" }
{ "type": "area", "outlines": [[{ "x": 0.1, "y": 0.1 }, { "x": 0.3, "y": 0.1 }, { "x": 0.2, "y": 0.4 }]] }
```

- `x` and `y` go from 0 to 1, from the top left corner, relative to the width and height of the picture.
- `radius` is relative to the longer side. It is optional, and so is `name`.
- An area has up to 50 outlines with 3 to 500 corners each. They are closed, without repeating the first corner.

#### game.json for taking-turns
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

See [the game](taking-turns.md) for the meaning of everything.

| Field | Explanation |
| --- | --- |
| `inheritance` | Optional, like everything in it. The values above are the standard ones. |
| `defaults.kind` | The kind of new rounds. |
| `rounds[].kind` | `sort`, `list` or `match` |
| `rounds[].shortName` | Optional. Only used in the list of rounds in the Creator. |
| `rounds[].question` | A single text. |
| `rounds[].strikes`, `points`, `nothingLeft` | Optional, and inherited if they are missing. 1 to 3 strikes, 0 to 100 points, and `nobody`, `everyone` or `fewestStrikes`. |
| `inheritance.timerSeconds` | 5, 10, 15, 20, 30 or 60. |

For `sort`:

| Field | Explanation |
| --- | --- |
| `unitType`, `unit` | Like those of `estimation`, see [Units](simple-question-answer.md#units). |
| `direction` | `ascending` or `descending` |
| `startLabel`, `endLabel` | Optional. What the ends of the list mean. |
| `reference` | The position of the item that is in the list from the beginning, starting from 0. |
| `items` | 3 to 20 items with a `text`, an `image`, or both, and a `value`: a number, or a date as `YYYY-MM-DD`. |
| `tiebreaker` | Optional. `release` is `oneByOne` or `allAtOnce`, and `items` has 1 to 10 items like those above. |

For `list`:

| Field | Explanation |
| --- | --- |
| `numbered` | Whether the order of the entries is a ranking. |
| `entries` | 2 to 50 entries. Other names in `text` are separated by `\|`. `detail` is optional. |

For `match`:

| Field | Explanation |
| --- | --- |
| `categoryLabel`, `valueLabel` | Optional. Headings of both sides. |
| `pairs` | 2 to 20 pairs of a `category` and a `value`. Both have a `text`, an `image`, or both. |
| `categoryBaits`, `valueBaits` | 0 to 5 items without a partner for each side. |

#### game.json for quick-succession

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
        "higherLower": {
            "strikes": 1,
            "nothingLeft": "nobody",
            "points": 1,
            "timer": { "start": "manual", "seconds": 30, "autoLogin": true }
        }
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
            "kind": "liar",
            "statement": "I am a capital city",
            "items": [{ "text": "Paris" }, { "text": "Sydney", "liar": true }]
        },
        {
            "kind": "higherLower",
            "question": "Which country has more inhabitants?",
            "unitType": "custom",
            "unit": "inhabitants",
            "higherLabel": "More",
            "lowerLabel": "Fewer",
            "items": [
                { "text": "France", "value": 68000000 },
                { "text": "Italy", "value": 59000000 },
                { "text": "Germany", "value": 84000000 }
            ]
        }
    ]
}
```

See [the game](quick-succession.md) for the meaning of everything.

| Field | Meaning |
| --- | --- |
| `inheritance` | One object for each kind of round, with values for all rounds of this kind without own ones. All of them can also be directly in a round. |
| `defaults` | The `kind` of new rounds. |
| `pool` | Content that several rounds use. Every type of game can have one and defines what is in it, and it is missing if there is nothing. Here: `rapidQuestions`, up to 500 questions for all rounds of the kind `rapid` with the end `pool`. |
| `rounds[].kind` | `rapid`, `liar` or `higherLower` |
| `rounds[].shortName` | Optional. Only for the list of rounds in the Creator. |

Settings of `rapid`, in `inheritance.rapid` or in a round:

| Field | Values | Default |
| --- | --- | --- |
| `seconds` | Time for each question, 3 to 30 | `5` |
| `revealSeconds` | Time of the solution, 1 to 10 | `2` |
| `answering` | `immediately` or `untilTime` | `immediately` |
| `strikes` | With how many strikes a player is out, 1 to 3 | `1` |
| `nothingLeft` | `nobody`, `everyone` or `fewestStrikes` | `nobody` |
| `points` | For winning the round, 0 to 100 | `1` |

Rounds of the kind `rapid`:

| Field | Meaning |
| --- | --- |
| `questions` | 0 to 100 questions, each with a `text`, an `image`, or both, and an `answer`, which is `true` or `false`. |
| `end` | What follows after them: `{ "type": "round" }` for nothing, or `{ "type": "pool" }` for the shared list, with an optional `max` from 1 to 500. |

Settings of `liar`, in `inheritance.liar` or in a round:

| Field | Values | Default |
| --- | --- | --- |
| `seconds` | Time for each item, 3 to 30 | `10` |
| `points` | `correct`, `wrongEffect` and `wrong`, as for a buzzer in [simple-question-answer](#gamejson-for-simple-question-answer) | 1 point, and 1 point for all opponents after a wrong buzz |

Rounds of the kind `liar`:

| Field | Meaning |
| --- | --- |
| `statement` | Always visible during the round. |
| `items` | 2 to 30, each with a `text`, an `image`, or both. They are shown in this order. `liar: true` means that the item does not fit the statement. |

Settings of `higherLower`, in `inheritance.higherLower` or in a round: `strikes`, `nothingLeft` and `points` as for `rapid`, and:

| Field | Values | Default |
| --- | --- | --- |
| `timer.start` | `manual`: only by the host, or `item`: with every item | `manual` |
| `timer.seconds` | As for the other timers | `30` |
| `timer.autoLogin` | Whether all choices are logged in when the time is up | `true` |

Rounds of the kind `higherLower`:

| Field | Meaning |
| --- | --- |
| `question` | Always visible during the round. |
| `unitType`, `unit` | What all values are, as for [taking-turns](#gamejson-for-taking-turns). |
| `higherLabel`, `lowerLabel` | Optional. The texts of both buttons. |
| `items` | 3 to 50, each with a `text`, an `image`, or both, and a `value`, which is a number, or a date as `YYYY-MM-DD`. They are played in this order. |

### Validation
- The structure of every file is checked when loading. A broken file never crashes the app, but leads to an understandable message that names the file and the field.
- The Creator can open and save unfinished battles, e.g. with empty questions or answers. It refuses battles that it cannot show completely, see [the editor of the game](simple-question-answer.md#editor).
- A battle is playable if it has a name and at least one game, every game has a name and at least one regular round, all rounds are complete, and all referenced assets exist.

### Skins
A skin can change the look of all components on screen, the background, as well as the announcement animation, e.g. for themed battles (Marvel Superheroes, Ancient History, etc.).

- The skin is active for everyone from the Lobby up to and including the BattleResults, and is removed afterwards.
- A game can have a skin and a background image of its own. They are active from its announcement up to and including its GameResults, on top of those of the battle. From weakest to strongest: styles of the app, background and skin of the battle, background of the game, skin of the game.
- It is loaded after the styles of the app and takes precedence over them.
- All colors, fonts, spacings, borders and shadows of the app are CSS variables with the prefix `--bm-`. Simple skins only change these.
- Components have stable class names with the prefix `bm-` (e.g. `bm-player-tile`, `bm-buzzer`, `bm-question`), and states are data attributes (e.g. `data-buzzed`). Internal class names are not part of this and can change at any time.
- The announcement animation is made purely with CSS, so a skin can replace it. The app moves on after a fixed time of 5 seconds, independent of the animation.
- `url(assets/...)` in the skin refers to files in the root *assets* folder, e.g. fonts or images. In the skin of a game, it refers to the *assets* folder of this game. The files can be added in the Creator.
- External addresses are blocked, so that opening a foreign .battle file does not contact unknown servers. `@import` is not supported.
- The available variables, class names and data attributes are documented in `docs/skinning.md` during implementation.

## The .bpg file
The battle progress file is a single JSON file. It does not contain the battle itself, only the progress, so the .battle file is needed as well.

```json
{
    "formatVersion": 3,
    "battleId": "3f0c8f3e-6a56-4c0e-9d0b-5b8a4b7f1c22",
    "battleName": "The legendary big brain battle",
    "fingerprint": "9b74c9897bac770ffc029102a200c5de...",
    "joinCode": "K7RX2P",
    "savedAt": "2026-12-24T20:15:00Z",
    "phase": "inGame",
    "players": [
        { "id": "a8d0...", "name": "Alice", "battlePoints": 1 },
        { "id": "c41f...", "name": "Bob", "battlePoints": 0 }
    ],
    "finishedGames": [
        { "winners": ["a8d0..."], "battlePoints": 1, "roundPoints": { "a8d0...": 16, "c41f...": 11 } }
    ],
    "currentGame": {
        "index": 1,
        "roundIndex": 4,
        "roundPoints": { "a8d0...": 2, "c41f...": 2 },
        "moduleState": null
    },
    "log": [
        { "time": 1798143300000, "kind": "players", "code": "joined", "players": ["Alice"] },
        {
            "time": 1798143612000,
            "game": 1,
            "round": 3,
            "gameType": "simple-question-answer",
            "kind": "points",
            "code": "pointsCorrect",
            "players": ["Bob"],
            "values": { "change": 1, "total": 2 }
        }
    ]
}
```

| Field | Explanation |
| --- | --- |
| `fingerprint` | Identifies the exact content of the .battle file, see below. |
| `phase` | `inGame`, `gameResults` or `finished`. A finished battle cannot be resumed. |
| `currentGame` | Only for `inGame`. `roundIndex` is the round that will be played next, i.e. the one that was interrupted. Tiebreaker rounds are counted after all regular rounds. |
| `finishedGames[].index` | Position of the game in the battle. Only there if it is not the same as the position in this list, i.e. if a tiebreaker game was played before all regular games were. |
| `currentGame.moduleState` | For games that have to remember more between rounds than the points. `quick-succession` uses it for `poolPosition`, the number of questions of the shared list that were used. |
| `currentGame.skippedRounds` | Optional. The indexes of rounds before `roundIndex` that were skipped, as nothing was left for them. |
| `log` | What has happened so far, the latest at the end, at most 2 000 entries. It contains no finished texts, so that it can be translated: `code` is the key of a text of the app, or of the game if there is a `gameType`. `time` is in milliseconds since 1970. `game` and `round` are positions, and missing in the lobby or between rounds. `players` contains names. |

If the `battleId` fits but the `fingerprint` does not, the .battle file was edited after the battle started. In this case, resuming is refused with a message that explains this.

### Fingerprint
The fingerprint is used for the .bpg file and to check whether a player has loaded the same .battle file as the host. It is the SHA-256 hash of the sorted list of all files in the zip, each with path, uncompressed size and CRC-32 checksum. All of these can be read from the directory of the zip, so that large files do not have to be loaded completely.

## Versions
- **Version 9** of the .battle file added the game type `taking-turns`. Older files are used as they are.
- **Version 10** of the .battle file added the game type `quick-succession`, and `pool` in every game.json. Older files are used as they are.
- **Version 8** of the .battle file added the answer types `tolerance`, `hints` and `order`, and the unit type `year`. Older files are used as they are.
- **Version 7** of the .battle file added more regions and several countries as the section of a map. Older files are used as they are, except for maps with the section `germany` or `country`, which cannot be opened anymore.
- **Version 6** of the .battle file added media in answers. Older files are used as they are.
- **Version 5** of the .battle file added effects for images. Older files are used as they are.
- **Version 4** of the .battle file added settings for media. The standard values are what the app did before, so older files are used as they are.
- **Version 3** of the .battle file added maps as answers. Nothing else has changed, so older files are used as they are.
- **Version 2** of the .battle file added more answer types, points, timers and inheritance. Missing fields have the same meaning as in version 1, except for `autoStartTimer: true` of a buzzer, which becomes a `timer` that starts with a buzz for 5 seconds. 
- **Version 3** of the .bpg file added the log. Older ones cannot be used anymore.
- `formatVersion` is increased when a change is not compatible with older versions of the app.
- Older .battle files are converted when loading. The file on disk is only changed when the user saves.
- Files with a newer `formatVersion` than the app knows are refused, with a message to update the app (reload the page).
