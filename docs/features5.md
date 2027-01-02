# Features & Improvements 5: Media and gameplay

Images can be animated with effects, all media get settings for starting and covering, and answers can contain media. In addition, there are some improvements for the host. Extends [SPEC.md](../SPEC.md), [simple-question-answer.md](spec/simple-question-answer.md) and [file-formats.md](spec/file-formats.md).

**Do not commit this file.** All steps of [7.5](#75-order) are implemented.

- Sections 1 to 6 describe **what** is built, section 7 **how**.
- Section 8 lists the details that were decided.

The effects were extended after trying them out: adjustable curves instead of a linear change, whole blocks for pixelate, a color layer with blend modes, more shapes, paths and strips. [simple-question-answer.md](spec/simple-question-answer.md#effects-for-images) has the current list and replaces the table in 1.1.

**Terms**

- **Animated image**: an image with at least one effect. All others are **normal images**.
- **Clip**: everything that runs over time, so videos, audios and animated images.
- **Covered**: players see a black area instead of the image or video.
- **Buzzer types** and **login types**: as in [simple-question-answer.md](spec/simple-question-answer.md).

## 1. Animated images

An image is distorted and gets clearer over time, e.g. for "Who is this?". Together with the answer type `buzzer`, the first one who recognizes it gets the point. It works with all answer types.

### 1.1 Effects

Each effect has a **strength** from 1 to 100 %, which it starts with. Some have one more option.

| Effect        | What it does                                                                                                              | 100 % means                               | Option                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------- |
| Pixelate      | Large blocks of a single color, which get smaller                                                                         | the image is about 4 blocks wide          |                                        |
| Black & white | Colors come back slowly                                                                                                   | no color at all                           |                                        |
| Blur          | Gets sharper                                                                                                              | only blurry areas of color                |                                        |
| Puzzle        | Jigsaw pieces at their correct place are uncovered one after another, in random order                                     | all pieces are covered                    | Pieces: small, medium, large           |
| Flashlight    | Only a circle is visible, which wanders around randomly and grows                                                         | the circle is about 1/6 of the image wide | Speed: slow, medium, fast              |
| Deform        | Bends the image                                                                                                           | barely recognizable                       | Shape: spiral, zigzag, wobble, fisheye |
| Rotate        | Spins, gets slower, and stops exactly upright                                                                             | one turn per second                       | Direction: left, right                 |
| Wiggle        | Swings to both sides at the same pace, but less and less far                                                              | 45° to each side                          |                                        |
| Shredder      | Vertical strips are shifted up or down randomly, and move to their place. What leaves at the top comes back at the bottom | shifted by up to half of the height       | Strips: 8, 16, 32                      |

- All of them decrease **linearly** until they have no effect anymore. For the puzzle, one piece after the other is uncovered at the same interval. For rotate, it is the speed that decreases.
- The exact values for 100 % are adjusted while building the preview.
- **Random** things (order of the pieces, path of the flashlight, offsets of the strips) are saved with the image. The preview is therefore exactly what everyone sees later, and all players see the same. A button rolls them again, e.g. if the face is uncovered too early. Images that inherit the same effects still get a different order each.
- Rotating does not make the image smaller. Whatever leaves the frame is cut off.

### 1.2 Combining effects

Every effect has an **offset** (seconds from the start, 0 by default) and a **length** (in seconds, more than 0). The list of effects has an order.

- An effect is active **from the very beginning**, in full strength. After its offset, it decreases for its length, and is gone afterwards.
- This way, effects run at the same time, one after another, or overlap.
- They are applied in the order of the list: the first one to the original image, the second one to the result, etc.
- The same effect can be used several times, e.g. two different deformations.
- The image is finished as soon as the last effect is gone.

Example with 15 seconds in total:

| Effect        | Offset | Length | 0 s to 5 s | 5 s to 10 s | 10 s to 15 s |
| ------------- | ------ | ------ | ---------- | ----------- | ------------ |
| Pixelate      | 5      | 10     | full       | decreases   | decreases    |
| Black & white | 0      | 5      | decreases  | gone        | gone         |
| Shredder      | 10     | 5      | full       | full        | decreases    |

### 1.3 While playing

- An animated image is controlled **like a video**: the host can play, stop and restart it for everyone. Before the start, it is shown in full strength and does not move.
- A buzz stops it. It does **not** continue by itself after a wrong answer, although the buzzers are open again. The host has to click play.
- For login types, it also stops when answering is closed. Otherwise, it would give the solution away while answers are being revealed.
- **Only one clip runs at a time**, as today. Starting an animated image stops a video or audio, and the other way round. A picture that gets clearer while music plays is therefore not possible.
- The host sees the same effects as the players, and the elapsed and total time of the effects.
- Enlarging works as for all images, and does not interrupt anything.
- The effects do not depend on the system setting for reduced motion, as they are part of the question.

## 2. Settings for all media

### 2.1 Settings

| Setting                  | Normal image | Animated image | Video  | Audio  |
| ------------------------ | ------------ | -------------- | ------ | ------ |
| Start automatically      | -            | off            | off    | off    |
| Covered before the start | off          | off            | **on** | -      |
| Covered while stopped    | -            | **on**         | **on** | -      |
| Covered after a buzz     | off          | -              | -      | -      |
| Stop when someone buzzes | -            | always         | always | **on** |

The table shows the standard values. For videos and audios, they are what the app does today, so existing battles do not change until the solution (see [2.3](#23-with-the-solution)).

- **Start automatically**: starts together with the round. As only one clip runs at a time, only the first one with this setting starts. The Creator shows a warning if there are several.
- **Covered before the start**: the host uncovers the image, or starts the clip. Without any effect if it starts automatically, so it is grayed out then.
- **Covered while stopped**: applies to every stop, no matter whether because of a buzz, the host, another clip, or closed answering, and also to the end of a video. If it is off, the current frame stays visible. An animated image that is finished is never covered.
- **Covered after a buzz**: only for normal images, as they cannot be stopped. The host has to uncover it again. Hidden for login types.
- **Stop when someone buzzes**: if it is off for an audio, it plays on while the player answers. Hidden for login types.

### 2.2 Covering

- Players see a black area with the size of the image or video, as for videos today.
- The host always sees the image or video, with the note **"Hidden for players"** as long as it is covered.
- Normal images that can be covered get a button "Show to players" below them. A click on the image itself still enlarges it.
- The host can also cover and uncover everything by hand with a [right click](#51-menus).
- Buzzers and answer fields are open from the beginning, also if everything is covered.

### 2.3 With the solution

This is the moment the solution is revealed. For buzzer types, it is the end of the round. For login types, it is after closing and revealing single answers.

- Everything is uncovered and stays uncovered, also while stopped.
- **Animated images**: the host can **fast-forward**. The remaining effects run out within 1.5 seconds for everyone. They do not do this by themselves. Restart shows them again.
- **Videos and audios**: the host can **scrub**, by dragging or clicking on the progress bar, and play from there. Everyone gets the same position:
    - It also works while the clip is playing, which then continues from the new position.
    - While dragging, the players follow up to 5 times per second. After releasing, the position is exact.
    - The arrow keys move the focused bar by 1 second, with Shift by 5.
- Before the solution, scrubbing is not possible, neither is fast-forward.
- A running video or audio continues when the solution is revealed, as today.
- A video that has ended keeps its last frame. "Play" starts it from the beginning.

### 2.4 In the Creator

- The page **Inheritance** of a game gets a section "Media" with normal images, animated images, videos and audios. It contains the settings above, and the effects for all images.
- Each media file inherits its settings, or has its own. For images, effects and the other settings are independent of each other. An image can also have no effects, although the game has some.
- This also covers rounds from media: they inherit, so "Who is this?" with 20 images only needs the effects once.
- Below each media file, a summary shows what is used, e.g. "Pixelate, black & white, 15 s". The fields only appear for own values, as for points and timer.
- **Editor for effects**: a list that can be sorted by dragging, with effect, offset, length, strength and option. Next to it is a preview:
    - Play, stop, and a bar for scrubbing. Changes are visible immediately.
    - A timeline with one bar per effect shows when they are active and when they decrease.
    - A button for rolling random things again. It belongs to the image, also if the effects are inherited.
    - On the page Inheritance, the preview shows the first image that inherits the effects, or an example.
- If several rounds are selected, the settings can be changed if all of them have the same media files, as today for replacing files.

## 3. Media in answers

- The solution can contain any number of images, videos and audios, in addition to the normal answer. They use the same editor as the question, below the answer.
- The answer itself is still needed, as the host has to know what is correct. For `multipleChoice`, the options are enough, as today.
- Everyone sees them together with the solution, never earlier. The host sees small previews in the solution card from the beginning.
- They have no effects and are never covered. The only setting is **start with the solution**, off by default. It stops a clip of the question that is still running. If several have it, only the first one starts.
- The host controls and scrubs videos and audios as in [2.3](#23-with-the-solution).

**Layout**, if the question has media as well:

```text
+--------------------------------------+
|             Who is this?             |
+--------------------------------------+
+----------------------------+ +-------+
|                            | | quest.|
|                            | | img 1 |
|        ANSWER MEDIA        | +-------+
|                            | +-------+
|                            | | quest.|
|                            | | img 2 |
+----------------------------+ +-------+
+--------------------------------------+
|        Solution: Ada Lovelace        |
+--------------------------------------+
```

- The answer media take the main space, and those of the question move into a small strip next to them. Everything can still be enlarged. In portrait format, the strip is below.
- The host can still control the media of the question in the strip.
- In rounds with a map, the map keeps its space. The answer media are at the top of the narrow column that already contains the media of the question.

## 4. Reopening a round

For the case that the host has closed answering by accident, or the timer has.

- The edit menu gets the button **"Reopen answering"**. It is available after closing, until the solution is revealed.
- It only exists for login types. For buzzer types, closing a round reveals the solution right away, and already has to be confirmed.
- Everyone has to log in again. What they have entered is kept and can be changed, as after freeing.
- If answers of single players were already revealed, this has to be confirmed, as others might have seen them. They are hidden again.
- The timer does not start again by itself. The host can start a new one.
- Media stay as they are: whatever was stopped has to be started again by the host.

## 5. Right click

### 5.1 Menus

All of these can also be done in another way, except for covering by hand. The menus are only shortcuts.

| Where                                                    | Entries                                                                                                                                                   |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Player during a round** (tile, or the answer above it) | Raise or lower round points. Buzzer types: ban or allow again. Login types: free the answer, reveal it, or give and take the point, depending on the step |
| **Player in the lobby**                                  | Remove, as with the existing button. Not in a resumed battle                                                                                              |
| **Player in the results of a game**                      | Raise or lower battle points                                                                                                                              |
| **Media of a round**                                     | Play or stop, restart, fast-forward, cover or uncover for players                                                                                         |
| **Creator: games and rounds**                            | Duplicate, delete, move to or from the tiebreakers                                                                                                        |
| **Creator: media files**                                 | Replace, move up or down, remove                                                                                                                          |

- During a battle, only the host has these menus.
- Entries that exist for the round but are not possible right now are grayed out. Those that never fit are hidden, e.g. banning for login types.
- The menu for points stays open, so that several points can be given at once. All others close after a click.
- Covering by hand is possible until the solution is revealed. It does not stop a clip. The next "play" uncovers it again.
- **Several rounds**: if the round under the mouse is part of the selection, the menu applies to all selected rounds. Otherwise, it selects this round first.
- Deleting asks for confirmation as usual, and everything in the Creator can be undone.
- The menus close with Escape, by clicking elsewhere, or when the round changes. They can be opened with the menu key or Shift+F10 on a focused element, and used with the arrow keys.

### 5.2 Menu of the browser

- From the lobby to the results of the battle, the menu of the browser is blocked for everyone. Otherwise, "Save image" would show an image that is still covered or distorted. In text fields, it still works (paste, spelling).
- In the main menu and the Creator, it is only replaced where we have a menu of our own.
- This is no real protection, as the players have the file anyway. Firefox always shows its own menu with Shift.

## 6. Checks in the Creator

| Problem                                                                  | Kind    |
| ------------------------------------------------------------------------ | ------- |
| Length of an effect is empty or 0                                        | error   |
| File of an answer is missing                                             | error   |
| Several media of a question, or of an answer, start automatically        | warning |
| Animated GIF or WebP with effects: it stands still until the effects end | warning |

## 7. Implementation

### 7.1 Drawing the effects

**Recommendation: own shaders with WebGL 2**, without a library.

|                       | WebGL 2                     | CSS and SVG filters                                          | Canvas 2D                                        |
| --------------------- | --------------------------- | ------------------------------------------------------------ | ------------------------------------------------ |
| All effects           | yes                         | no pixelate, spiral or fisheye that work the same everywhere | yes, but deforming means calculating every pixel |
| Stacking in any order | yes, one pass after another | hardly                                                       | yes                                              |
| Speed in Full HD      | no problem                  | depends on the browser                                       | deforming is too slow                            |

- WebGL 2 is already needed for maps, and part of "Check browser".
- **Everything depends only on the position in seconds**, the effects and the random number. There is no state from frame to frame, so stopping, scrubbing, reconnecting and the preview need nothing special, and everyone sees the same.
    - Rotate: with the speed `v` at the start and `r` seconds left of the length `L`, the angle is `v · r² / (2L)`. During the offset, it additionally is `v` times the remaining offset. So it always ends at 0°.
- Browsers only allow about 16 WebGL contexts per page. One context draws all images, and copies them to normal canvases.
- Large images are reduced to at most 2 048 pixels. SVGs are drawn in the size they are needed.
- After the last effect, the original image is shown. Only then does an animated GIF move.
- **Without WebGL 2**, an animated image stays covered until the solution, with a message. The original must never be shown instead, as this would be an unfair advantage. The player gets a warning before getting ready, as for maps.

### 7.2 State of the round

- [clips.ts](../src/domain/media/clips.ts) is also used for animated images, with these additions:
    - `seek` as a new command with a position
    - `speed`, so that fast-forward is just a clip that runs faster
    - `ended`, so that the position stays at the end instead of jumping to the beginning
- The logic knows how long the effects take from the file, and ends them itself with `nextEventAt`. This function must return the earlier one of timer and effects. For videos and audios, the browser of the host still reports the end.
- `RoundState` gets `covered`, a list of the media that players do not see. Start, stop, buzz, solution and the host change it. The interface only shows what is in there.
- `startRound` needs the context, to start and cover media.
- The media of the answer have ids of their own (`a0`, `a1`, ...). Actions for them are ignored until the solution is revealed.
- New actions of the host: `setCovered`, `reopen`, and `seek` and `forward` for clips. `seek` and `forward` are ignored before the solution.
- `reopen` goes from `closed` to `answering`, turns answers into drafts, and clears `shown`, `awaited` and the timer. `hasAutoStarted` stays.

### 7.3 File format

`formatVersion` became 5 with step 3, and the protocol version 9. Both are raised again with media in answers. The own settings of an animated image are in `animatedPlayback` instead of `playback`. Older files do not have to be converted, as missing fields mean the standard values. The .bpg file does not change.

```json
{
    "media": {
        "effects": [
            { "type": "pixelate", "offset": 5, "length": 10, "strength": 100 },
            { "type": "puzzle", "offset": 0, "length": 15, "strength": 100, "pieces": "medium" }
        ],
        "animatedImage": { "autoStart": true, "coverBefore": false, "coverStopped": true },
        "audio": { "autoStart": false, "stopOnBuzz": true }
    },
    "rounds": [
        {
            "question": [
                { "type": "text", "value": "Who is this?" },
                { "type": "image", "value": "ada.jpg", "seed": 4711 },
                {
                    "type": "image",
                    "value": "hint.jpg",
                    "effects": [],
                    "playback": { "coverBefore": true, "coverOnBuzz": false }
                }
            ],
            "answerType": { "type": "buzzer", "openAgain": true, "bannedAfterWrong": true },
            "answer": "Ada Lovelace",
            "answerMedia": [{ "type": "video", "value": "ada.mp4", "autoStart": true }]
        }
    ]
}
```

- `media` of the game contains what is inherited: `effects`, `image`, `animatedImage`, `video` and `audio`, all optional. It is not part of `inheritance`, as the keys there are answer types.
- `effects` and `playback` of a media file are its own values, and inherited if they are missing. An empty list means no effects.
- `seed` is only there after rolling again. Otherwise, the random number is calculated from the file name, so that every image is different.

### 7.4 Code

| Layer                                  | Change                                                                                                           |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `domain/media/effects.ts` (new)        | Schema of the effects, total length, strength at a position, random order and path. Pure functions with tests.   |
| `domain/media/clips.ts`                | `seek`, `speed` and `ended`.                                                                                     |
| `logic/schema.ts`, `settings.ts`       | Structure above, and looking up what is inherited.                                                               |
| `logic/round.ts`                       | Covering, automatic start, reopening, and media of the answer.                                                   |
| `logic/editing.ts`                     | `listAssets` with the media of answers, otherwise the Creator removes these files when saving. New problems.     |
| `widgets/ImageEffects/` (new)          | The only place that knows WebGL shaders. Gets image, effects, random number and position as props.               |
| `ClipPlayer`, `Question`, `MediaFrame` | Animated images, cover, scrubbing, fast-forward.                                                                 |
| `widgets/ContextMenu` (new)            | Common menu for all cases, also for the keyboard.                                                                |
| `GameStage`, `PlayerTile`              | The entries of a game for a player are described once, and used by the edit menu and the right click.            |
| `ui/` of the game                      | Section "Media" in the inheritance, settings and editor for effects, media of the answer, layout with the strip. |
| Documentation                          | Specs, decisions.md, skinning.md (class names for menu, cover and strip), rules in the intro, example battle.    |

Details that are easily missed:

- The cover is black instead of transparent, and the image below is not part of the page while it is covered.
- An enlarged image must also be covered, and the menu has to be above it.
- Dragging a scrub bar sends the state to everyone. It must not be written into the progress file each time.

### 7.5 Order

Each step can be a separate pull request.

1. **Host**: menus for the right click, and reopening.
2. **Media settings**: file format, inheritance, covering, automatic start, scrubbing.
3. **Effects**: first a prototype with all shaders, then playing, then the editor.
4. **Media in answers**, with the new layout.

### 7.6 Risks

- **Linear might not feel linear**: a pixelated face is mostly recognized during the last part of the time. This has to be tried out in the prototype. If it is a problem, the size of the blocks could follow another curve.
- **Automatic tests** need WebGL 2 without a graphics card, as for maps. The calculations are tested without it.

## 8. Confirmed details

1. Media settings and effects are inherited from the game.
2. Covers disappear with the solution, not when answering is closed.
3. "Covered while stopped" applies to every stop, not only to a buzz.
4. Reopening is possible after single answers were revealed, but with a warning.
5. Only one clip at a time, also for animated images.
6. An audio can play on after a buzz.
7. Any number and kind of media in answers, large, with the media of the question in a small strip.
8. The puzzle has jigsaw shapes. Rotate gets slower.
9. Random things are saved, and can be rolled again.
10. The host sees the effects, but never a cover.
11. Fast-forward takes about 1.5 seconds.
12. All right-click menus of section 5.1, and no browser menu during a battle.
13. Effects stop when answering is closed for login types, but videos and audios play on as today (1.3).
14. A normal image is uncovered with a button, as a click on it already enlarges it (2.2).
15. A video that has ended keeps its last frame after the solution, instead of going back to the first one (2.3).
16. Media in answers have no effects and covers, and the text of the answer is still needed (3).
17. Reopening keeps what players have entered, only the login is lost (4).
18. Without WebGL 2, a player does not see animated images until the solution (7.1).

## 9. Not included

- Effects for videos, or for media in answers
- Effects that get stronger over time, or other curves than a linear one
- Points that depend on how early someone buzzes
- Several clips at the same time
- Undoing a wrong click on "Correct" or "Wrong". Points can still be corrected by hand.
- Changing effects of several rounds with different images at once, except through inheritance

---

## Original draft

**Additions to Media and Gameplay**

Images can now be animated using visual effects. This allows us to play games like "Who is this?", where e.g. a image is distorted through pixelation and gets clearer as time goes on, the players then have to buzzer. First to guess right gets the point. Animated images:

- Define (Effect) (Offset) (Length) (Strength? optional)
- Effect list: Pixelate, Black&White (Desaturate), Blur, Puzzle (one part of the image unveiled after another, random, puzzle piece size choosable), Flashlight (like osu mod, rolling around randomly), Deform (Spiral, Zig-Zag, Wobble, Fisheye), Rotate or Wiggle (continually), Shredded (like in put through a shredder, image gets split into columns, they start with a random height offset and slowly decrease that, wraparound for all overshoots)
    - All with working preview
    - All will decrease in effect linearly.
- By defining Offset, Length and the order the effects are set in, they can be combined (played at the same time, stacked in a certain order) to play at the same time, or to play one after another, or a mixture of both
    - Effects that are defined to only play after an offset, will still be applied from the very start. E.g. pixelate offset 5 will be applied from second 0 to 5 in full strength, and then decrease in strength for the set length, until it becomes completely deactivated.
    - Will behave like video: Once someone buzzers, effects stop until continued by host, blackout optional.

- All media types get new settings:
    - Auto start (for audio, video & animated image, but not for normal images)
        - default: off for all
    - Blackout before start (only if autostart is not set, for everything except audio)
        - Host has to unveil an image manually by clicking, or start video / animated image
        - Deactivated if auto-start is selected.
        - default: on for video, off for image & animated images
    - Blackout after buzzer (for everything except audio, for audio this is playback stop)
        - default: on for video, audio and animated images, and off for normal image.
        - No auto continue after buzzer was wrong, host manually continues by clicking on play
    - After round is closed:
        - Blackout disabled
        - Host can click on fast-forward image effects till end (if they haven't finished already)

**Some quality of life features**

- After the round has closed and the solution is presented:
    - The Host can scrub through the audio and video and play it from there (e.g. to replay a special or identifying moment), which gets synchronized with everyone else.

- In case of an accidental close by the moderator:
    - A round can be re-opened in the edit menu, if the solution hasn't been revealed yet.
    - Whether someone has logged in their answer isn't saved, so everyone has to login again.

- Answer can now contain media.
    - In case the field is already quite occupied, because the question already contained media, it will be shoved out of the way / made smaller.

- Implement rightclick (overwrite) functionality:
    - Right click on during game players -> The stuff you can find in the edit menu: Ban or unban from answering again, free (un-login) them, increase points or decrease them
    - If you find other instances where a rightclick functionality could improve things, please report them to me and then we can add this to the feature (creep :D) list

Do not commit this file.
