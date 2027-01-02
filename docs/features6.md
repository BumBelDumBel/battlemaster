# Features & Improvements 6: Maps as answers

A new answer type `map` for the simple question-answer game: players answer by placing a pin on a map. Extends [simple-question-answer.md](spec/simple-question-answer.md) and [file-formats.md](spec/file-formats.md).

**Do not commit this file.** Everything in here is implemented.

- Sections 1 to 6 describe **what** is built, section 7 **how**.

## 1. Answering

- `map` is a **login type**. Closing, freeing, revealing, timer and auto-login work as for `estimation`.
- Players always answer with **one pin**, no matter whether the solution is a point or an area.
    - A click on the map places the pin, another click or dragging moves it.
    - Placing it does not log it in. This needs the login button. When answering is closed, a placed pin counts.
- The solution is one of these:

| Solution                      | Example                             | Hit                             |
| ----------------------------- | ----------------------------------- | ------------------------------- |
| Point                         | "Where is Petra?"                   | never, only the distance counts |
| Circle: point with a radius   | within 50 km of Petra               | inside the circle               |
| Area: one or several outlines | Colorado, Benelux, Bermuda Triangle | inside the area                 |

### 1.1 Distance

- The distance is always the **real distance on the globe**, also on the flat map. Mercator stretches everything far from the equator, so a pin that looks closer is not necessarily closer. The intro mentions this in the automatic rules if there is a round with a flat map.
- For a hit, it is 0. Otherwise, it is the shortest distance to the point, or to the border of the circle or area.
- It is shown in kilometers, below 1 km in meters.
- The earth is treated as a sphere with a radius of 6 371 km. The error is at most about 0.5 %, and is the same kind of error for everyone.

### 1.2 Points

The settings are those of `estimation`, can be inherited, and have the same default values. Only their meaning is adapted:

| Setting                      | Meaning for maps                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------ |
| Strategy `closest` (default) | **Everyone with a hit** gets the points. If nobody has one, the closest player does.                   |
| Strategy `ranked`            | As for estimations. Everyone with a hit shares the first place, and the places after them are skipped. |
| Points                       | For the hit, or for the closest player                                                                 |
| Bonus                        | In addition, for a hit. Grayed out if the solution is a point without a radius.                        |

The host only has to decide with `closest`, if nobody has answered, or if nobody has a hit and several players are equally close.

## 2. Map settings of a round

These are part of the answer type, so they also exist in the defaults, for rounds from media, and when editing several rounds.

| Setting                  | Values                                              | Default   |
| ------------------------ | --------------------------------------------------- | --------- |
| Shape                    | flat (Mercator), globe                              | flat      |
| Section                  | world, a preset region, own section, single country | world     |
| Borders                  | none, countries, countries and states               | countries |
| Look                     | basic, physical                                     | basic     |
| Players can move the map | on, off                                             | on        |

### 2.1 Section

- **Presets**: World, Europe, Germany, Asia. In addition Africa, North America, South America and Oceania, as they cost nothing.
- **Own section**: move and zoom the map in the Creator, then "Use this section".
- **Single country**: everything outside of it is faded, and pins can only be placed inside. Any country can be chosen.
    - The preset "Germany" is different: it shows the section around Germany, and neighbouring countries are normal parts of the map.
- For all others, the section is the limit for pins.
- The world starts without the Antarctic, as it would make everything else a lot smaller. It can be reached by moving the map, but not if this is off.
- The section of a country consists of its largest part and everything near it. Otherwise, the one of France would reach from the Caribbean to the Indian Ocean. Distant parts like French Guiana cannot be reached then.
- The section always fits **completely into the playable area** (see [3](#3-screen)). As screens have different shapes, some see more around it, but nobody sees less. Pins are still only possible inside the section, whose edge is visible.
- The solution has to be inside the section or country, at least partly for areas. Otherwise, this is an error in the Creator.

### 2.2 Moving

- **On**: players can move and zoom, but not leave the section. A button returns to the start.
- **Off**: the map stays as it is. The flat world map then only has an accuracy of roughly 40 km per pixel on a Full HD screen, because the playable area is smaller than the screen. The Creator shows a hint if the solution is a point, or an area that would be tiny.
- **The globe can always be rotated**, as half of it would be unreachable otherwise. With "off", only zooming is not possible. With a region or country, its center cannot leave the section.
- The map cannot be tilted, and north is always at the top.
- The maximum zoom is limited to what the data supports, about 600 m per pixel at the equator. More would only look precise.
- Everyone moves their own map. It is not synchronized.

### 2.3 Borders and look

- **Basic**: only land and water in the colors of the app, which skins can change.
- **Physical**: heights as colors and shading, plus rivers and lakes. The colors take the climate into account, so deserts and green areas are recognizable. There are no exact biomes.
- "In state borders" means the first level below countries, e.g. the 16 states of Germany or the 50 of the USA. In some countries, the data is finer than expected: France has departments, and the United Kingdom has counties and boroughs.
- Borders show who actually controls an area, as in the data of Natural Earth. For disputed areas, this is not the view of every country.
- **There are no names on the map** while playing, as they would give away answers. After the solution was revealed, only its own name is shown.

## 3. Screen

- The map fills the **whole screen**, and everything else is on top of it. This is also the case for the host.
- The **playable area** is what remains between question, host, players and answer panel. The section is centered in it, and it is measured, so it also fits after resizing the window, or if a long question needs more space.
- Components get an opaque or blurred background where it is needed for reading. Gaps between them belong to the map, so clicks and dragging go through.
- If a player clicks on a spot that is covered, nothing happens. With "moving off", nothing of the section is ever covered.
- **Question**: only as wide as its text, at the top.
- **Images and videos**: small previews at the left edge, below each other. A click enlarges them, and another click or Escape puts them back, as today. For the host, they are below the question on the left, with the controls for clips.
    - An audio is a narrow bar there.
    - If there are too many, the column can be scrolled.
- **Answer panel**: a hint until a pin was placed, then the login button. It is much flatter than the buzzer.
- In portrait format, the map is only behind the question area, as the components need everything else.

## 4. Course of a round

1. **Answering**: players place their pin. As with other login types, everyone only sees who has logged in. The host sees all pins immediately, also those not logged in yet (faded), as well as the solution.
2. **Closed**: the host reveals pins one by one, by clicking on the player as today. Everyone sees the pin on their map, in the color of the avatar and with the name. The view stays where it is, unless the pin is outside of it. Then it moves so that all revealed pins are visible.
3. **Solution**: everyone sees the solution highlighted with its name, all pins, a line from each pin to the closest point of the solution, and the distances. The map moves so that all of this is visible. Moving and zooming is possible for everyone from now on, also if it was off before.
    - The lines are the shortest way on the globe, so they are curved on the flat map.
    - Above the avatars: the distance, or a mark for a hit.
4. If the host ends the round, the same is shown, without points.

- Pins that are close to each other keep their exact position. If their names overlap, only the one under the mouse pointer is complete.
- If a player reloads the page, the pin is back in its place, but the section starts from the beginning.

## 5. Creator

### 5.1 Setting the solution

The Creator shows a map with the section, the borders and the look of the round. There, the names of countries and states appear when hovering over them. The solution can be set in these ways:

- **Click on the map**: a point.
- **Coordinates**: pasted as decimal numbers (`30.3285, 35.4444`), as copied from Google Maps or OpenStreetMap. Also with degrees, minutes and seconds.
- **Search**:
    1. While typing, it searches **local data**: countries, states, and natural regions like deserts, mountain ranges and islands. This needs no internet.
    2. The button "Search in OpenStreetMap" finds everything else, e.g. Petra. It is only used when clicking it.
    - Results show name, type and country, and a preview on the map.
    - If a result has an outline, the creator chooses between point and area. For countries and states, area is preselected.
- **Countries and states**: click them on the map. Several of them become one area.
- **Draw**: click corner by corner, and close the shape at the first one. Corners can be moved, added and removed afterwards. One shape per solution. Drawn edges must not cross each other.
- **Circle**: every point has the field "Radius", empty at first. It can also be changed on the map.

The chosen outline is **copied into the battle**. So the solution stays the same if the map data changes, and nothing has to be looked up while playing.

- The solution has an optional **name**, filled in by the search. It is shown with the solution, and to the host during the whole round. Without it, the coordinates are shown.
- When switching the answer type, a solution on the map is not kept, and neither is a text turned into a place.
- **Rounds from media**: `%title%` is not searched automatically, as the rules of the search service forbid this. These rounds start without a solution.

### 5.2 Checks

| Problem                                                  | Severity   |
| -------------------------------------------------------- | ---------- |
| No solution                                              | unfinished |
| Solution outside of the section or country               | error      |
| Drawn shape with fewer than 3 corners, or crossing edges | error      |
| Point without a radius, but a bonus                      | warning    |
| Tiny target on a map that cannot be moved                | warning    |

## 6. Network and data protection

- **During a battle, nothing is requested from other services.** All map data is part of the app. It is loaded completely from its own website when a battle with maps is opened, i.e. before a player counts as ready.
- **In the Creator**, only the OpenStreetMap search contacts another service, and only by pressing the button. The search text and the IP address go to the OpenStreetMap Foundation, which is mentioned next to the button.
- The [usage policy of the search service](https://operations.osmfoundation.org/policies/nominatim/) has to be respected:
    - at most 1 request per second **for all users of the app together**, and only a moderate number of users
    - no search while typing, no automatic or systematic requests
    - results are cached, and not requested twice
    - "© OpenStreetMap contributors" has to be visible
- An outline from OpenStreetMap that is saved in a battle is subject to the ODbL. The battle remembers where it is from, and the app shows the credit together with the solution.

---

## 7. Proposed implementation

### 7.1 Library: MapLibre GL JS

|                           | MapLibre GL JS 6               | d3-geo with own canvas                             | Leaflet     | OpenStreetMap embed |
| ------------------------- | ------------------------------ | -------------------------------------------------- | ----------- | ------------------- |
| Globe and flat map        | both                           | both, any projection                               | only flat   | only flat           |
| Moving and zooming        | built in, on the graphics card | to be built, everything is redrawn for every frame | built in    | built in            |
| Physical map on the globe | built in                       | to be built with WebGL                             | no          | no                  |
| Works with local data     | yes                            | yes                                                | yes         | no                  |
| Size (gzip)               | 270 kB + 144 kB worker         | well below 50 kB                                   | about 45 kB | none                |

**Recommendation: MapLibre** (`maplibre-gl` 6.23, BSD-3-Clause). As Mercator is wanted, the only strong argument for d3-geo is gone. The embed is not suitable: it needs the internet while playing, shows names, and pins cannot be read from it. Sizes of d3-geo and Leaflet are estimates, those of MapLibre are measured.

- It is loaded with a dynamic `import()`, so that battles without maps do not get slower. The app has a single bundle of 770 kB so far (uncompressed), and MapLibre has 1.5 MB.
- It needs **WebGL 2**. "Check browser" gets a new entry for it, and there is a message if a battle with maps is opened without it.

### 7.2 Map data

All from [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), which is in the public domain. No credit is needed.

| Data                           | Source                                            | Size                     |
| ------------------------------ | ------------------------------------------------- | ------------------------ |
| Countries and states (4 596)   | 1:10m, simplified together to 25 %                | 0.85 MB (gzip, measured) |
| Rivers and lakes               | 1:10m, simplified to 25 %                         | 0.3 MB (gzip, measured)  |
| Natural regions for the search | 1:10m, simplified to 15 %, only in the Creator    | 0.3 MB (gzip, measured)  |
| Physical map                   | relief with height colors, 16 384 pixels in width | 7.1 MB (measured)        |

- The scripts `scripts/build-map-data.mjs` and `scripts/build-map-relief.mjs` convert a fixed version and write the results to the repository. They only run when the data should change, not with every build. Tools: `mapshaper` and `sharp`, only for development.
- The vector data is TopoJSON, so that common borders are only saved once. Countries and states are simplified **together**, otherwise their borders do not match.
- The physical map is converted to Mercator and saved as WebP tiles in **one** file with an own, very simple structure (_relief.tiles_), so no library is needed for it. It is loaded completely and read from memory. This way, the web server does not need range requests, which are not documented for Cloudflare. A single file may have 25 MB at most there.
- OpenStreetMap tiles are no alternative: their [policy](https://operations.osmfoundation.org/policies/tiles/) forbids loading them in advance and using them offline.

### 7.3 File format

`formatVersion` becomes 3, and the protocol version 6. Older files do not have to be converted.

```json
{
    "answerType": {
        "type": "map",
        "shape": "flat",
        "section": { "type": "preset", "name": "europe" },
        "borders": "countries",
        "look": "basic",
        "canMove": true
    },
    "answer": {
        "type": "point",
        "lat": 30.3285,
        "lng": 35.4444,
        "radius": 50,
        "name": "Petra",
        "source": "osm"
    }
}
```

- `section` is `{ "type": "preset", "name" }`, `{ "type": "bounds", "west", "south", "east", "north" }` or `{ "type": "country", "code": "DEU" }`. If it crosses the date line, `east` is larger than 180.
- `borders`: `none`, `countries`, `states`. `look`: `basic`, `physical`.
- An area is `{ "type": "area", "polygons": [...], "name", "source" }`, with the coordinates as in GeoJSON (longitude first).
- `radius` is in kilometers. `source` is `osm`, or missing.
- Outlines are simplified to at most about 2 000 corners and 4 decimals (11 m). OpenStreetMap can already return them simplified.
- Long edges get additional corners. Otherwise, a border along a circle of latitude, like the one of Colorado, would be a different line on the globe than on the map, up to about 6 km apart.

### 7.4 Code

| Layer                                  | Change                                                                                                                                                                     |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/geo/` (new)                    | Distance of two points, distance to an outline, point in area (also across the date line and at the poles), closest point, parsing coordinates. Pure functions with tests. |
| `logic/schema.ts`, `settings.ts`       | `map` with the settings above, answer kind `map`. Points and timer use the existing shape of `estimation`.                                                                 |
| `logic/round.ts`                       | `GivenAnswer` gets `{ lat, lng }`.                                                                                                                                         |
| `logic/judging.ts`                     | `measure`, `rankAnswers`, `suggestCorrect`, `isClear` and `pointsForAnswers` for maps.                                                                                     |
| `application/ports/places.ts` (new)    | Interface for the search.                                                                                                                                                  |
| `infrastructure/places/` (new)         | Search with Nominatim: one request per second, cache, checks the answer with Zod.                                                                                          |
| `presentation/widgets/WorldMap/` (new) | The only place that knows MapLibre. Gets section, look, pins and areas as props.                                                                                           |
| `GameStage`                            | New optional area `backdrop` behind everything, and measures the playable area.                                                                                            |
| `ui/` of the game                      | `MapAnswer` for players, `MapOverview` for the host, `MapEditor` for the Creator.                                                                                          |
| `eslint.config.js`                     | `maplibre-gl` is only allowed in the widget.                                                                                                                               |
| `contentSecurityPolicy.ts`             | `worker-src 'self'`, and the address of Nominatim in `connect-src`.                                                                                                        |

Details that are easily missed:

- **The solution is not sent.** `viewFor` contains it at the end of a round, and an outline with thousands of corners would be sent with every change. As for `multipleChoice`, players take it from their file once it is revealed.
- **The host cannot check whether a pin is inside the chosen country**, as the logic does not know the map data. Only the app of the player checks this. This is acceptable, because players have the file with the solution anyway.
- **Pins and names are HTML elements** on top of the map. MapLibre needs special font files for text in the map, which are not needed this way. They also get the class names for skins.
- MapLibre normally does not let the world become smaller than the screen. This has to be replaced with `transformConstrain`, so that the whole world fits into the playable area.
- `renderWorldCopies` is off, otherwise there are several Europes on a wide screen. It is only on for sections that cross the date line. The sides are filled with the color of the water.
- The colors come from new CSS variables (`--bm-map-land`, `--bm-map-water`, ...). MapLibre cannot read these itself, so the widget passes them on. The physical map cannot be changed by skins.
- **Keyboard**: the arrow keys move the pin after it was placed.

### 7.5 Order

1. **Prototype** of the widget alone, to check the biggest risks: fitting a section into the playable area for the flat map and the globe, limits when moving the globe, fading a country, and the speed with all states on a weak computer.
2. Script for the map data, and the physical map.
3. `domain/geo`, schema, judging, and round logic, with tests.
4. Fullscreen layout, and the round for players and host.
5. Creator: map settings, clicking, coordinates, circle, countries and states, local search.
6. OpenStreetMap search, and drawing shapes.
7. Rules, "Check browser", example battle, skinning.md, specs, and tests in the browser.

After step 5, maps are already usable. Step 6 can be a separate pull request.

**Done**: 1 to 7. The page for the prototype was removed again.

### 7.6 Risks

- **Automatic tests**: Playwright needs WebGL 2 without a graphics card. If this is unreliable in Firefox or in the checks on GitHub, these tests only run in Chromium, and the logic is tested without a map.
- **Search service**: there is no guarantee for its availability. All other ways to set a solution work without it. It is behind an interface, so it can be exchanged.

### 7.7 Results of the prototype

The widget is in _src/presentation/widgets/WorldMap_, and the page for trying it out is _map-prototype.html_ (only on the development server).

| Risk                                | Result                                                                                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Section fits into the playable area | Yes, for 8 presets and 8 countries, flat and as a globe, also after resizing and for the host. The globe needed an own calculation, as it is seen in perspective. |
| Limits when moving                  | Work with `transformConstrain` for both. On the globe, the center stays in the section, so its surroundings are visible at the edge.                              |
| Fading a country                    | Works, also for enclosed countries (Lesotho) and across the date line (Russia, Fiji).                                                                             |
| Pins                                | Exact to the pixel, also across the date line. Clicks next to the globe or outside of the country are ignored.                                                    |
| Content Security Policy             | Works in the built page without any change. `worker-src` is not needed, as `script-src 'self'` applies.                                                           |

Speed with all states in Full HD, while moving all the time:

|                                               | Ready after | Flat         | Globe        |
| --------------------------------------------- | ----------- | ------------ | ------------ |
| Chromium, RTX 5090                            | 0.7 s       | 160 fps      | 160 fps      |
| The same with a processor slowed down 6 times | 2 s         | 155 fps      | 155 fps      |
| Firefox, RTX 5090                             | 1 s         | 160 fps      | 160 fps      |
| Chromium without any graphics card            | 0.8 s       | 19 to 27 fps | 13 to 14 fps |

- Not tested: a real laptop with integrated graphics. It will be somewhere between the last two cases.
- Tiny countries like the Vatican are only a dot at the maximum zoom, so they make no sense as a section.
- The physical map was added afterwards. It also runs with 160 fps on the RTX 5090, and nothing is requested while moving.
- Not part of the prototype: own sections, pins of others, and the solution.

## 8. Confirmed details

1. Distances are only shown in kilometers and meters, without miles.
2. New rounds start with the flat world map, country borders, the basic look, and moving on.
3. There are additional presets for the other continents.
4. In portrait format, the map does not fill the whole screen.
5. Overlapping names of pins are shortened, instead of moving the pins apart.
6. Rounds from media start without a solution on the map.

## 9. Not included

- Players who answer by selecting a country or drawing an area
- `buzzer` rounds with a map, or a map as part of the question
- Points depending on the exact distance, like in GeoGuessr
- Own map images, e.g. of a fantasy world
- Cities, streets or satellite images

---

## Original draft

- Play field:
    - Full map as either a globe or as a flat map
    - Only a part of the map (Presets, or set yourself), without moving:
        - Presets: Europe, Germany, Asia, World
    - Or only within a single country (everything else is partially faded)
- toggle-able Borders:
    - None, Country, In state borders
- Map type:
    - basic (essentially no distinctions except between water and land), physical / topographic (with height, rivers, water bodies, and biome information)
- Answer types:
    - Straight pin at a single point
    - Area, hit or after judging distance
- Players need the entire area to play, so the map should be fullscreen with all components put on top of it.
    - Keep in mind the playable area is only in the middle, so the solution has to be located in there (the presets also have to focus their playable area there and not cutoff something under the moderator's avatar)
    - If the question contains images, videos or anything big, there must be away to put them aside (or only let them be small and have them popup on click).
- Optional:
    - Let the player move on the map (especially with the globe)

Research

- Use something like openstreetmap embed to set answers correctly?
    - Like if someone defines "Where is Colorado?", "Where is the Petra located?" do I have to input coordinates? Or is there a simpler way to locate these on a map and extract them?
    - I'd prefer all map data to be local, so no API request to anywhere during the game show (API request during creation is OK though)
