# Features & Improvements 7: Map, quality of life, log and video effects

Improvements for maps and the Creator, a log for the host, and effects for videos. Extends [SPEC.md](../SPEC.md), [simple-question-answer.md](spec/simple-question-answer.md) and [file-formats.md](spec/file-formats.md).

**Do not commit this file.** Nothing in here is implemented yet.

- Sections 1 to 4 describe **what** is built, section 5 **how**.
- Section 6 is research. Nothing of it is built with this file.
- Section 7 lists what was decided.
- The new answer types and games have their own files: [features8.md](features8.md) (answer types), [features9.md](features9.md) ("Taking turns") and [features10.md](features10.md) ("Quick succession").
- **No backwards compatibility** as long as the version of the app starts with 0: there are no conversions, and older files may not open anymore, see [5.2](#52-file-format).

## 1. Maps

### 1.1 Borders

The borders no longer follow Natural Earth everywhere:

| Area                                                                   | Now             | In the future |
| ---------------------------------------------------------------------- | --------------- | ------------- |
| Baikonur                                                               | own country     | Kazakhstan    |
| Crimea and Sevastopol                                                  | Russia          | Ukraine       |
| Akrotiri, Dhekelia, United Nations buffer zone                         | 3 own countries | Cyprus        |
| Guantanamo Bay                                                         | own country     | Cuba          |
| Northern Cyprus, Somaliland, Kosovo, Taiwan, Palestine, Western Sahara | own countries   | unchanged     |

- This applies to everything: drawn borders, the choice of countries and states, the search, and the faded area around a country.
- Baikonur also disappears as a state, and becomes part of the region around it.
- Outlines are copied into the battle, so a solution "Ukraine" from before does not contain Crimea until it is chosen again.
- The names of some countries are changed to the usual ones, as they are hard to find in the list: "People's Republic of China" becomes "China", "The Bahamas" becomes "Bahamas", "The Gambia" becomes "Gambia".

### 1.2 Section

The dropdown has two groups with a line in between:

1. World, Single country, Country grouping
2. Europe, Africa, North America, Central America, South America, Asia, West Asia, Central Asia, South Asia, East Asia, Southeast Asia, Oceania

"Own section" still appears at the end if one was set with the button.

New regions, whose exact edges are adjusted on the screen:

| Region          | Contains                                                       | West, south, east, north |
| --------------- | -------------------------------------------------------------- | ------------------------ |
| Central America | Mexico to Panama, Caribbean                                    | -118, 5, -58, 34         |
| West Asia       | Turkey, Caucasus, Sinai, Arabian Peninsula, Iraq, most of Iran | 25, 12, 61, 44           |
| Central Asia    | Kazakhstan, Uzbekistan, Turkmenistan, Kyrgyzstan, Tajikistan   | 46, 35, 88, 56           |
| South Asia      | Iran to Bangladesh, Sri Lanka, Maldives                        | 43, -1, 98, 40           |
| East Asia       | China, Mongolia, Korea, Japan, Taiwan                          | 73, 18, 150, 54          |
| Southeast Asia  | Myanmar to the Philippines and Indonesia                       | 91, -12, 142, 29         |

- Regions are **rectangles**, as before. They overlap (Iran is in two of them), and parts of neighbouring countries are visible and can be clicked. For exact borders, there are the groupings.
- **Germany is removed** as a region. "Single country" replaces it, where everything around is faded, and pins are only possible inside.

### 1.3 Countries and groupings

- **Search in the list**: typing filters the list. It finds the start of any word, and ignores accents. It also knows:
    - codes with two and three letters (US, USA, DE, DEU)
    - abbreviations and other names: UK, UAE, DRC, Britain, England, Holland, Czechia, Türkiye, Burma, Swaziland, Macedonia, Ivory Coast / Côte d'Ivoire, Cape Verde / Cabo Verde, East Timor / Timor-Leste, Vatican, etc.
    - Entries that are found by another name show it: "United Kingdom (UK)".
    - The search for the solution uses the same names, so "UK" also works there.
- **Mainland only**: a switch below the country. It leaves out everything that is far away from the largest part. It only appears if it makes a difference.
    - Checked with the current data (a gap of more than 3°): the USA without Alaska and Hawaii, Spain without the Canaries, Portugal without Madeira and the Azores, Ecuador without Galápagos, Norway without Svalbard. Close islands stay, e.g. the Florida Keys, Corsica, or all of Japan and Indonesia.
    - Puerto Rico and Guam are already separate countries in the data.
    - The parts that are left out are faded, and pins are not possible there.
- **Country grouping**: any number of countries, which can be searched and ticked. A row of presets fills the list, which can still be changed afterwards.
    - Looks and works like a single country: everything else is faded, and pins are only possible inside.
    - The battle saves the countries, not the name of the preset. So changing a preset later does not change any battle.
    - "Mainland only" applies to all of them together.

| Preset                  | Countries                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| UK & Ireland            | United Kingdom, Ireland                                                                                 |
| Benelux                 | Belgium, Netherlands, Luxembourg                                                                        |
| DACH                    | Germany, Austria, Switzerland                                                                           |
| Scandinavia             | Denmark, Norway, Sweden                                                                                 |
| Nordic countries        | Scandinavia, Finland, Iceland, Åland, Faroe Islands                                                     |
| Baltic states           | Estonia, Latvia, Lithuania                                                                              |
| Visegrád Group          | Poland, Czech Republic, Slovakia, Hungary                                                               |
| Balkans                 | Albania, Bosnia and Herzegovina, Bulgaria, Croatia, Greece, Kosovo, Montenegro, North Macedonia, Serbia |
| Former Yugoslavia       | Slovenia, Croatia, Bosnia and Herzegovina, Serbia, Montenegro, Kosovo, North Macedonia                  |
| Iberian Peninsula       | Spain, Portugal, Andorra, Gibraltar                                                                     |
| European Union          | all 27 members                                                                                          |
| Caucasus                | Georgia, Armenia, Azerbaijan                                                                            |
| Former Soviet Union     | all 15 successor states                                                                                 |
| Levant                  | Israel, Palestine, Lebanon, Syria, Jordan                                                               |
| Gulf states             | Saudi Arabia, United Arab Emirates, Qatar, Bahrain, Kuwait, Oman                                        |
| Maghreb                 | Morocco, Western Sahara, Algeria, Tunisia, Libya, Mauritania                                            |
| Horn of Africa          | Ethiopia, Eritrea, Djibouti, Somalia, Somaliland                                                        |
| Korea                   | North Korea, South Korea                                                                                |
| Indochina               | Vietnam, Laos, Cambodia                                                                                 |
| Australia & New Zealand | Australia, New Zealand                                                                                  |

"Great Britain" from the draft is called "UK & Ireland": Great Britain is only the island with England, Scotland and Wales.

### 1.4 Tiny solutions

The closest zoom shows about 600 m per pixel at the equator. This is how large some solutions are on the screen:

| Solution   | World map | Closest zoom |
| ---------- | --------- | ------------ |
| Angkor Wat | 0.1 px    | 2.5 px       |
| Vatican    | 0 px      | 2 px         |
| Monaco     | 0.1 px    | 6 px         |
| Dähre      | 0.8 px    | 38 px        |

So the area of Angkor Wat cannot be hit on purpose, and Dähre is only invisible when zoomed out.

- **Dot instead of nothing**: if a part of the solution is smaller than about 12 pixels, a dot marks it, which always has the same size. As soon as the area is large enough, the dot disappears.
    - This applies to the Creator, to the host, and to everyone when the solution is shown. The same problem exists there, too.
    - Parts that are close together share a dot. Solutions with several distant parts, e.g. Kiribati, get one for each group.
    - The dot is only a mark. It does not make the area larger for judging.
- **Warning** in the Creator if an area or circle is smaller than 10 pixels, even at the closest zoom that players can reach: "Too small to be hit. A point is a better choice, as the closest player gets the points then." The button **"Use as a point"** next to it converts it and keeps the name. This extends the existing warning, which so far only exists for maps that cannot be moved.
- In the search results, "Point" is highlighted instead of "Area" for such places.

### 1.5 Endless scrolling

- The flat **world map** can be moved to the left and right without an end, in the Creator and while playing. North and south stay limited.
- On wide screens, the world is therefore repeated at the sides, where only water was shown before. If the map cannot be moved, it is also repeated, but stays as it is.
- Pins, lines and the solution are visible in every repetition, and pins can be placed in all of them. The result is the same.
- Regions, countries and own sections stay limited, as leaving them makes no sense.

### 1.6 Buttons

- **Reset view**: moves to the center at the bottom, into the panel with the login button and the timer. After logging in and with the solution, it stays there. The host has no such panel, so there it is in the center above the players.
- **Use visible section**: at the height of the dropdown instead of its label.

## 2. Creator and lobby

- **Show rules before the game** is off, unless it is switched on for a game.
    - The automatic rules also explain things like the distances on flat maps. Without them, the host has to mention these.
- **Last battles**: a list of up to 8 battles in the Creator popup and in the Host popup, the latest first.
    - Each entry shows the name of the battle, the file, and when it was last used. A click opens it, and a small button removes it from the list, but never deletes the file.
    - Battles are added when they are opened, saved for the first time, or hosted.
    - The browser may ask for permission again. If the file was moved or deleted, there is a message with the option to remove the entry.
    - Only in Chrome and Edge. Other browsers cannot remember files, so there is no list.
- **Lobby**: the host sees how many players are there and how many can join, e.g. "2 players, 2 to 4 possible". It is highlighted if there are too few, or if the battle is full. Not in a resumed battle, as nobody new can join there.

## 3. Log

The host can open a log of everything important that has happened in the battle.

### 3.1 Events

| Kind        | Events                                                                                                                                          |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Battle**  | started, resumed, tie decided, finished with winners                                                                                            |
| **Game**    | started, tiebreaker, finished with winners and battle points                                                                                    |
| **Round**   | started, answering closed (by the host or the timer), reopened, solution revealed, ended early, finished                                        |
| **Points**  | gained or lost with the reason (correct answer, wrong answer of someone else, bonus) and the new total, corrections by the host                 |
| **Players** | joined, disconnected, reconnected, removed, buzzed, judged as correct or wrong, banned, allowed again, logged in, freed, single answer revealed |
| **Media**   | started, stopped, restarted, ended, covered, uncovered, effects finished early, with the name of the file                                       |
| **Timer**   | started with its length, stopped, run out                                                                                                       |

- Not logged: typing, moving a pin, scrubbing, volume, and pings.
- Several corrections in a row for the same player become one entry: "Correction: Anna +3 (now 7)".

### 3.2 Display

- A button **"Log"** at the top right, below the question timer. It is available from the lobby to the results of the battle, only for the host.
- It opens a panel at the side that stays open while the host continues. Nothing is blocked.
- Each entry has the time of day, the time since the start of the round, an icon, and a text. The latest is at the bottom, and the panel follows unless the host has scrolled up.
- Entries are grouped by game and round. The kinds can be filtered.
- The log only shows. Undoing something from there is not possible.

### 3.3 Saving

- The log is part of the progress file and the backup, and continues after resuming.
- It is saved at the same moments as the progress. If the browser crashes, the last events of the interrupted round can be missing.
- After resuming, an entry says that the interrupted round starts again, and that its points no longer count. Corrections by the host are kept, as today.

## 4. Effects for videos

All effects of images also work for videos, with the same editor and preview.

- The effects follow the **position of the video**. If it stops, they stop, and if it starts from the beginning, so do they. After the last effect, the video plays on normally.
- Effects of a game are **separate for images and videos**, as an effect that fits a picture rarely fits a video. Both are off by default.
- All other settings of videos stay: covered before the start, covered while stopped, etc.
- **With the solution**, the host gets the button "Remove effects". They run out within 1.5 seconds, while the video plays on at normal speed or stays stopped. As for images, this does not happen by itself.
- If the effects take longer than the video, the editor shows a hint. The rest of them is never seen then.
- Sound is not changed. Media in answers still have no effects.
- Without WebGL 2, the video stays covered until the solution, as for images. "Check browser" in the main menu already tests this under "Maps and effects in games". Its text now also mentions videos with effects.
- The **main menu** itself now shows the result as well: if WebGL 2 is missing, a small warning appears at the button "Check browser", which opens the check. Otherwise, hardly anyone would look there before a battle. If everything works, nothing is shown.

---

## 5. Proposed implementation

### 5.1 Map data

- `build-map-data.mjs` gets a table with the changes of [1.1](#11-borders). Baikonur, the bases, the buffer zone and Guantanamo Bay are complete entries of Natural Earth, so they are only merged.
- **Crimea is part of the outline of Russia**, but exists as two states (`UA-43`, `UA-40`). So Russia and Ukraine are put together from their states. This has to happen before simplifying, so that borders of states and countries still match.
- The other views of Natural Earth (there is one for each of about 30 countries) are no alternative, as they would also change many other borders.
- Codes and usual names come from the same data. The additional names are a short list of our own, next to the names of the presets.

### 5.2 File format

`formatVersion` becomes 7.

```json
{ "section": { "type": "countries", "codes": ["BEL", "NLD", "LUX"], "mainland": true } }
```

- `countries` replaces `country`, which becomes a list with one entry. `mainland` is missing if it is off.
- `showRules: true` is written if the rules are shown. A missing value now means "off".
- `media.videoEffects` for the game, and `effects` and `seed` for a single video. If this is a separate pull request, the version is raised again.
- `.bpg` becomes version 3 with `log`: a list of time, position in the battle, code, player and values. It contains no finished texts, so that it can be translated later. At most 2 000 entries, afterwards the oldest are dropped.
- **Nothing is converted.** The version is raised, and that is all:
    - Battles with a map whose section is "Germany" or a single country cannot be opened anymore, not even in the Creator. All others still can.
    - Older `.bpg` files and backups cannot be resumed.
    - This also applies to [features8.md](features8.md) to [features10.md](features10.md). The existing conversions can be removed when they are in the way.

### 5.3 Code

| Where                                         | Change                                                                                                                                                          |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/geo/bounds.ts`, `mapSettings.ts`      | New regions, section `countries`                                                                                                                                |
| `WorldMap/sections.ts`                        | Section and "inside" for several countries, gap of 3° for the mainland, no limit to the sides for the whole world                                               |
| `WorldMap/regions.ts`                         | Search with codes and other names                                                                                                                               |
| `WorldMap/MapView.ts`                         | Dots, repeated world, pins in every repetition                                                                                                                  |
| `logic/editing.ts`                            | Warning for tiny solutions with the closest zoom that is possible                                                                                               |
| `widgets/SearchDropdown` (new)                | Choice of one or several entries with a search, also for the keyboard. The normal dropdown only gets the line between groups.                                   |
| `ports/storage.ts`, `infrastructure/storage/` | List of last battles. Files can be remembered in IndexedDB ([Chrome](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api)). |
| `application/hosting/BattleLog.ts` (new)      | Collects entries, merges corrections, limits the number                                                                                                         |
| `GameLogic`                                   | Optional `describeEvents(before, after, event, context)`: what has happened in a round. So every new game can have its own events.                              |
| `ImageEffects/`                               | A video as source, whose current frame is copied to the graphics card for every picture                                                                         |
| `logic/round.ts`                              | When the effects of a video were removed                                                                                                                        |

Details that are easily missed:

- The database of the browser gets version 2. Its upgrade currently creates all stores without checking, which fails for everyone who already has version 1. It now deletes all stores first. Remembered battle files and backups are lost once, but not the username, which is stored elsewhere.
- The start section of a grouping consists of the sections of its countries. Calculated all at once, distant members could be left out.
- The limit for the section of a country (10°) stays, so the USA without the switch still look as today.
- MapLibre shows every pin only once, in the repetition closest to its last position. Whether several pins for the same place work has to be tried out first. If not, a pin is only visible in the repetition that is closest to the center.
- The log must not become part of what is sent to players.
- Frames of a video are only available after something was loaded. Until then, players see the cover, never the original.
- An enlarged video with effects has to be checked in a real Firefox, as it had a problem with enlarged videos before.

### 5.4 Order

Each step can be a separate pull request.

1. **Small things**: rules off, number of players in the lobby, both buttons on the map.
2. **Countries**: map data, regions, search, groupings, mainland.
3. **Map view**: dots, warning, endless scrolling.
4. **Last battles**.
5. **Log**.
6. **Effects for videos**, first with a test of the speed in Firefox and on a weak computer.

## 6. Research

### 6.1 Effects for videos

**Possible, but not just copy and paste.** The shaders, the settings and the editor can be reused almost unchanged, as everything only depends on a position in seconds. New work is needed for these parts:

- Images are copied to the graphics card once, a video for every single picture. This is fast on most computers, but has to be measured.
- The end of a video is only known by the browser, while the end of the effects is calculated by the logic. For images, both are the same.
- For images, "fast-forward" makes the whole clip faster. For a video, only the effects may run out.

### 6.2 Higher resolution

**Not worth it at the moment.** The limit is not the zoom, but the data:

| Option                               | Gain                                         | Problem                                                                                                                                                                         |
| ------------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Only allow more zoom                 | none                                         | Rounded coasts and empty land, without anything for orientation                                                                                                                 |
| Natural Earth without simplification | smoother coasts, one or two more zoom levels | We keep 25 % of the corners, so the file grows noticeably (not measured). The data itself is [only generalized](https://purl.stanford.edu/hz772ng0160) and inaccurate in places |
| Finer relief                         | sharper mountains                            | Every level has four times the data: 7 MB become about 28 MB, above the limit of 25 MB per file of Cloudflare. It also needs another source                                     |
| Tiles from OpenStreetMap             | real detail, also roads and cities           | All zoom levels of the world take [about 120 GB](https://docs.protomaps.com/guide/getting-started). Without the internet during a battle, only a few levels are possible        |

- Even with two more levels, Angkor Wat would only have 10 pixels, and nothing around it would help to find it. The dot and the warning from [1.4](#14-tiny-solutions) solve this better.
- If you want one improvement, use Natural Earth without simplification and one more level. This is small, and can be measured together with step 2.
- For questions about a city, an own **image as a map** is much better, see [Pin on an image](features8.md#1-pin-on-an-image).

## 7. Decisions

1. This file specifies the improvements, the log, and video effects. New answer types and games are in files of their own.
2. Besides Baikonur and Crimea, only the tiny areas on Cyprus and Guantanamo Bay are merged.
3. Countries can be combined freely, with groupings as presets. The Balkans are without Slovenia and Romania, and DACH is without Liechtenstein.
4. "Mainland only" exists for all countries.
5. The dot for tiny solutions also appears for players with the solution.
6. The world is repeated at the sides on wide screens.
7. Last battles are in both popups, and only in Chrome and Edge.
8. Only the host sees the possible number of players.
9. The log is saved in the progress file. There is no download as text.
10. Effects for videos are built, as the last step. They only disappear with a button after the solution.
11. Backwards compatibility does not matter before version 1.0.

## 8. Not included

- New answer types and games, see [features8.md](features8.md), [features9.md](features9.md) and [features10.md](features10.md)
- A map with a higher resolution
- Country names in other languages in the search
- Undoing something from the log, downloading it, or showing it to players
- Last battles in Firefox and Safari

---

## Original draft

### Quality of life & smaller feature requests

### For Map Creation

- Move the "Use visible section" button (when creating a map answer) to the same height as the dropdown. Currently it's a bit too far up.
- When I use search to find something like "Angkor Wat" and click on area:
    - The area is too small to actually properly be hit
    - For very small areas the should be a warning if the are sub-pixel level and recommend using a Point instead
- Sometimes an area can disappear on the map selector if the area is too small to be shown when zoomed out to far. In this case, a dot should always stay visible instead of disappearing
    - Use a small location like "Dähre" in Germany and zoom out to test this

- Can you make the following changes to the map:
    - Remove Baikonur: I know this is under Russian control, but it's not really a country and you will never see this on a map in real life.
    - Add crimea back to Ukraine: Same reason as above, it's under Russian control, but still according to international law and recognition it belongs to Ukraine.

- Under the section dropdown:
    - Put World & Single Country and Country Groupings (new) to the top, then a line break, then the other options
    - Remove Germany as an option, as this is just single country > select Germany
    - Add the following regions:
        - Central America (including Mexico & the Caribbean)
        - East Asia (China, Japan, Korea, ...)
        - Southeast Asia (Myanmar, Philippines, Indonesia, ...)
        - South Asia (India to Iran)
        - West Asia (Georgia, Turkey, Sinai Peninsula, Arabian Peninsula, Irak, parts of Iran, ...)
        - Central Asia (Kazakhstan, Turkmenistan, ...)
- For Countries:
    - There should be a search for the dropdown, so I can enter "UK" and find things
        - Please make sure to also support search for common abbreviations and synonyms for countries, as in USA for United States of America, UK for United Kingdom
    - For the US add a "Mainland" option, only for the main part excluding Hawaii, Puerto Rico and other islands, as well as Alaska
- For Country groupings, add things like
    - Great Britain (UK + Ireland), Benelux, Scandinavia, Baltic States, Balkan, Korea (both), Australia + New Zealand, DACH (Germany, Switzerland, Austria), and whatever else you can find that is fitting.

- Can you make the flat preview map and in-game map horizontally infinitely scrollable?
- Put the "reset view" button from in game into the center bottom, where the login button is and the timer appears.

### Other

- Show Rules before the game defaults to "off"
- List of "last created / saved" for the battle creator popup
- In the lobby, the host showed see stated somewhere how many players (min, max) can join his battle.

### Logger

The host should be able to see a logger (by pressing a button or so), which shows and logs significant events of a battle (by time). Examples of such things:

- Point awarded / redacted
- Player (un)banned / buzzers / wins a round / game / (dis)connected
- round closed / reopened
- game begins / finished
- playback (of media X) (re)started / stopped, media (un)veiled
- etc.

### Research

- Add effects to videos too? Easy to implement? Just copy and paste?
- Higher resolution map with more zoom possible?
- New answer types? Which ones can you think of that we don't have yet?
- There is a few other games that I'd like to implement. I'd like your opinion on each of these whether to implement them here, or to create a new game type entirely:
    - Rapid Fire: 5 seconds per questions, answers are only true / false, rapidly one after another. You make a mistake and are out. Last one standing wins the round.
    - 10 Hints: A Game / Character / Show / Movie or else is searched. Game has 10 hints, that are progressively revealed. The earlier you buzzer, the more points you get (first hint = 10 points, ..., last hint = 1 point).
    - Sort: A bunch of items is given, each with a hidden value attached to it (like person - age, film - release year, car - horsepowers). Game is started with a reference item and value. Players iteratively pick an item and sort it into the list. First to make 1 / 2 / 3 mistakes is out and loses the round. If nobody fails, we move on to the next round with no points.
    - List: Similar to sort, a unfilled list of 10 / 20 / 30 items is given with a topic (e.g. top 30 movies on imdb, top 20 highest grossing games, top 30 companies by market value). Players have to name an entry. Correct ones are put in, if you name an incorrect one you get a strike. As above, with 1 / 2 / 3 strikes you lose the round.
    - Who's a liar?: In one round 10 or so values are shown after another, each for around 10 seconds. A statement is given, e.g. "I am a capitol city". Players have to buzz when the given item does not fulfill the statement. Then they get a point. On a wrongful buzz the opponents get points.
    - Tolerance Poker: Participants are given a question, where the generally do not know the answer exactly, but might have a reasonable guess as to what it is. After asking the question each 5 seconds the tolerance for getting the question right is increased. The players have to buzzer and make a guess that is within the bounds of the given tolerance. Example: "When did X happen?" Tolerance increases from 0 years -> 1 -> 2 -> 3 -> 5 -> 10 -> 15 ... Players guess has to be within RESULT +-TOLERANCE to be awarded a point.
    - Matching Game: Players are given 2 x 10 items. They have to match the items of one category into the items of category 2. E.g. "Birthday - Name", "Historic Event - Date", "Model name - Car manufacturer", etc. 2 items on both sides do not have a matching partner, they are bait.
