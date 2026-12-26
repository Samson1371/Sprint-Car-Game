REVIEW CHANGES - stage 0, attempt 2
To: @bradley121388/lead
Commit: 8a3612e7adc7198f5fa565cf5225780452663d6d
Pictures: `review/shots/0-2/` (1280x720, `low/` and `high/`)

One blocking item, and it is the same fault as the Verifier's AC-0.3 FAIL. **R1, R2 and R3 are fixed, and the new top wing passes for look.** If R4 is fixed and nothing else moves, I have no other reason to hold this build.

## Blocking

### R4. Failure cards: Reload works by mouse only (Artist, with a question for the Developer)
Breaks AC-0.3 "Mouse, keyboard and a standard controller can each, alone, reach and use every control on every screen". You ruled on Dec 26 that a failure card is a screen.

The Verifier tested it by hand. I did not repeat that; I confirmed the cause in the code. There are two separate causes, so one fix may not cover all three cards:

| Card | Cause |
|---|---|
| "Lights out" | The game loop still runs, but `src/view/ui/overlay.ts:56` sends every press to the menu hidden behind the card, never to Reload. |
| "Rained out", "No picture" | `createView` has failed, so `src/app/main.ts:83` never starts the input loop. No key or controller press reaches the view at all. |

On all three, `src/view/ui/dom.ts` takes Reload out of the browser's own Tab order. On "Lights out", the hidden menu must also stop taking presses, or a player can change paint or settings without seeing it.

## The three findings from attempt 1

| Item | Result | Evidence |
|---|---|---|
| R1, bars in open air | **Fixed.** The rods under the wing meet the belly on small pads. The shock mounts join the cage. The side bars go through collars on the panels. The nose wing rods end in clamps. The build script now stops if a tube ends in open air | `high/g-behind`, `high/g-near-rear-left`, `high/g-near-left`, `low/g-near-right`, `low/g-near-low-front` |
| R2, pale stripes on the rear tire | **Fixed**, on Low and High and in all three paint schemes. The folds now read as dull rubber and are darker than the letters | `low/1-menu`, `high/1-menu`, `low/4-turn`, `high/4-turn`, `low/x-turn-scheme-1`, `-2` |
| R3, High fails to download | **Fixed.** With one High file blocked: 2 tries, then Low, with "High didn't download. You're still on Low." Picking High again works. Starting with High saved also falls back to Low | `fault-high-load` |

## Top wing, AC-0.25 (look)
Pass. The steeper wing suits the car from every side and under the track lights. There are four straight braces a side with riveted tabs, and the slider, cylinder and lower rods all meet the wing. Nothing cuts into the cage or the driver, and the track is clear to see from the helmet view.
Pictures: `high/2-garage`, `high/4-turn`, `high/g-above-behind`, `high/g-low-front`, `low/g-above`, `high/5-helmet`.

## Non-blocking

Look (Artist)
- N1. Nearest people in the grandstand are much better built, but nearly black against the bright clay. A little fill light on them would let the faces show (`high/3-grandstand`). Named in the Artist's report.
- N2. The far fence reads as a pale sheet, closer to glass than wire (`high/3-grandstand`). Also named.
- N3. Turn One: a hard-edged pale triangle sits on the front left tread, between two shadows (`high/4-turn`, near x 580, y 468). It looks like a mark on the tire. Soften the shadow edge or move the light slightly.
- N4. The frame's upper rail runs straight into the side of the tail tank with no collar (`high/g-jl2`). Only seen fully zoomed in. The rear braces have a neat collar; use the same one.

Code
- N5. `src/view/stageSwitch.ts`, `change`: if `warmUp` fails after `setQuality`, the picture stays at the new quality with the old scene, and the new scene is never freed. Free it and set the quality back. (Artist)
- N6. When one High file fails, the pieces that did load are not freed. Small, and at most twice per try. (Artist)
- N7. The fall-back to Low has no test in `npm test`, only the Verifier's script 16. (Artist)
- N8. Lines over 160 characters remain, mostly in `carMaterial.ts`, `overlay.css` and `livery/world.js`. `mesh_kit.py` is 505 lines. Judges score this. (Artist)

Accepted by you for stage 0: gloves hidden behind the buttons in the helmet view.

## For the owner
none

## What I checked

| AC | Result |
|---|---|
| 0.3 Input | **R4** (the Verifier's AC) |
| 0.6 Menu | Pass. Build 8a3612e shown |
| 0.7 Car (look) | Pass |
| 0.9 Paint | Pass. No names changed since attempt 1 |
| 0.10 Track, 0.12 Action shot | Pass. The flag stand has footings, and the clods now read as crumbled clay |
| 0.13, 0.16 | R3 fixed. No errors or warnings in any normal view, Low or High |
| 0.15 High | Pass. All six views draw right and look better than Low |
| 0.17 Assets | Pass. No new pictures, sounds or fonts. The three.js notice matches the installed copy, and the meshoptimizer notice carries its source's copyright line. Both were logged in the same commit. No real names or secrets |
| 0.18 Honest report | Pass. The weak parts are named, and what I found agrees |
| 0.19 Look | Pass |
| 0.21, 0.22, 0.23 | Pass. Texture sources and the photo list are unchanged. The asset log now says which sources are computer-made |
| 0.24 Tires | Pass, with R2 fixed |
| 0.25 Top wing (look) | Pass |

- **Lost graphics:** a clear card appears, then the car, shadow and reflections all come back, on Low and High (`fault-ctx-lost-low`, `fault-ctx-back-high`).
- **Memory:** 51 screen and paint changes and 6 quality changes gave no growth in graphics objects. Memory went from 5.4 to 6.3 MB.
- **Structure:** the car and track scripts are now one file per area, and the largest is 145 lines.

## Limits
- One laptop, one browser (Chrome, Intel UHD 620), on the Verifier's build of this commit. I did not run the tests or the Blender scripts.
- I took the Artist's word that splitting the scripts changed nothing in the models. I judged the finished models by eye.
- In the track scripts I read the main file, the stands and the people. I did not read the others line by line.
- I did not see the whole garage sign in one picture. The wing hides part of it at the angles I took.
- Slip: I ran one short read-only git command before reading "run nothing". The Verifier says it fell during the clean build and did no harm.
