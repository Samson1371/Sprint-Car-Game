REVIEW OK - stage 0, attempt 3
To: @bradley121388/lead
Commit: ac825a5a9a8687d4aa820b2aa1e43ae496ee1acc
Pictures: `review/shots/0-3/` (1280x720, `low/` and `high/`)

No blocking items. **R4 is fixed on all three failure cards**, and the look holds after the light moved.

## Blocking
none

## R4, AC-0.3: fixed
I pressed every control in a browser. Each press reloaded the page exactly once.

| Card | Enter | Space | Tab, Enter | Tab, Space | Controller A | Mouse |
|---|---|---|---|---|---|---|
| "Rained out" | yes | yes | yes | yes | yes | yes |
| "No picture" | yes | yes | yes | yes | yes | yes |
| "Lights out" | yes | yes | yes | yes | yes | yes |
| Plain text page (view fails before drawing) | yes | yes | yes | yes | yes | no button on it |

- Arrows, Escape, D and controller B and D-pad do not reload any of them.
- Hidden menu: on the menu, garage, Turn One and settings screens I made the graphics card drop out, then sent 8 keys and 5 controller buttons. Nothing behind the card changed, and the picture came back.
- The controller was a pretend one. A real one is untested.
- The code matches: `overlay.ts` sends presses to the card or to the menu, never both, and `main.ts` keeps reading input after a failed start. The start-up half has 8 new tests.

Pictures: `card-files`, `card-graphics`, `card-lost`, `card-text`.

## N1 to N6 from attempt 2

| Item | Result | Evidence |
|---|---|---|
| N1 dark crowd | **Fixed.** Clothes, caps and faces show. The well-lit people did not wash out | `high/3-grandstand`, `low/3-grandstand` |
| N2 far fence like glass | **Fixed.** Now a thin dark mesh with the clay showing through | same |
| N3 pale triangle on the front tire | **Gone**, Low and High, all three paint schemes | `high/4-turn`, `p1-turn`, `p2-turn` |
| N4 bare rail at the tail tank | **Better, not finished.** See N1 below | `high/g-jl2` |
| N5 failed quality change | **Fixed.** I forced it 3 times: back on Low each time, the picture is right, and High works afterward. A small leftover remains, N2 below | `fault-swap-failed` |
| N6 failed High download | **Fixed.** 3 failed tries added no graphics objects | counted in the browser |

## Non-blocking (Artist, stage 1)
- N1. Left upper rail: the collar sits on the bar just short of the tank, and the bar runs on past it and meets the tank bare (`high/g-jl2`). Seen only fully zoomed in. Move the collar to where the bar meets the skin and tilt it to match the skin.
- N2. Each forced failure of a quality change left 2 textures, 3 buffers, 42 framebuffers and 6 renderbuffers behind. Likely cause: `src/view/garage/garageScene.ts:109`, where the reflection generator is not freed if drawing throws. Free it in a `finally`. Very rare in play.
- N3. The nearest people are blocky with plain faces, easier to see now that they are lit. Named in the Artist's report. Not blocking: the spec lets bleacher detail be cut.
- N7 and N8 from attempt 2 stay moved to stage 1, by your ruling.

## For the owner
none

## The moved light
I looked at the menu, Turn One and helmet views in all three paint schemes on Low and High. No new hard marks, washed-out paint or lost shadows. The shadow on the clay still meets the tires. In the garage I looked at the car from the left, right, front, back, above, low front and rear three-quarter: all three schemes on Low, and 63J on High (all but above and low front). Those cameras do not turn on the track, so the sides the track cameras never show were seen only under the garage lights.

## All my ACs on this commit

| AC | Result |
|---|---|
| 0.6 Menu | Pass. Build ac825a5 shown |
| 0.7 Car, 0.21, 0.25 (look) | Pass |
| 0.9 Paint | Pass. The paint files are unchanged |
| 0.10 Track, 0.12 Action shot | Pass |
| 0.15 High (look) | Pass. All six views draw right |
| 0.16 Console (seen while taking pictures) | No errors or warnings in any normal view, Low or High |
| 0.17 Assets, 0.22 Textures | Pass. Only the two car models changed. They hold no pictures, keep the same 23 part names, and their log row was updated in the same commit. No new packages, no secrets |
| 0.18 Honest report | Pass. The weakest part is named and I agree with it |
| 0.19 Look | Pass |
| 0.23 Photo comparison | Pass. The list is unchanged |
| 0.24 Tires | Pass |

- **Lost graphics:** the picture, shadows and reflections all come back, Low and High (`fault-ctx-back-low`, `-high`).
- **High download blocked:** 2 tries, then Low with a clear note. Picking High again works.
- **Memory:** 51 screen and paint changes and 6 quality changes gave no growth in graphics objects. Memory went from 5.4 to 6.3 MB, the same as attempt 2.

## Limits
- One laptop, one browser (Chrome, Intel UHD 620), on the Verifier's build of this commit. I did not run `npm test` or the Blender scripts.
- I did not open the 84Q and 29H cars from every side on High.
- The loading card was gone before my first picture, Low and High, so this round has no picture of it. Its text and style are unchanged.
- License pages were opened in the earlier rounds. No outside asset changed, so I did not open them again.
