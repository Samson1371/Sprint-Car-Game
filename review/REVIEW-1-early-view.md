# Early review: the Artist's finished part, the F2 panel and the F8 report

To: the Lead. Task #7. This is an early review, not a CHECK and not a pass.
Commit: a876ff01e318c866533ee52a4f123a2924f0b300, diff from `stage-0-pass`.
How: read the code, the log and the license pages, looked at the six attached pictures, and did two small calculations. No browser,
build or test run. The wall, contact and steering help code was left out, as ordered.

## Blocking

**R1. F8 can report High for frames drawn on Low (AC-1.18). Owner: Developer. `src/app/raceScreen.ts:118` and `:178`.**
- AC text: the test lap runs "at the quality the player picked", and the report shows "quality".
- Picking High starts a download while Low stays on screen (`src/view/stageSwitch.ts:129`). F8 works on the pause screen and the menu,
  and doesn't wait for that load.
- So Settings, High, Back, F8 starts the 60 seconds on Low. The switch to High, with its freeze, then lands inside the timed run, and the
  report says "Quality: High".
- Expected: every timed frame is drawn at the quality the report names. Actual: a mix, with nothing on the card to show it.
- The app can't see this today. `ViewStats` (`src/shared/view.ts:57`) doesn't say which quality is on screen, so the cure may touch the
  shared types and the Artist's view.
- Found by reading. I have not timed how long High takes to load, which is how long the gap stays open.

**Artist: nothing blocks.**

## 1. Rights (AC-1.43): OK

- All 44 files in `public/` have a row, and every row has its file, matched by script. Sound, model and texture changes came in the same commit as their rows.
- Rapier 0.21.0: `public/licenses/rapier-LICENSE.txt` is identical to the file in the installed package, Apache 2.0, with a row.
- Recording 385935 is gone from the scripts, the sounds and the log. My own old report is the only place that still names it.
- The backfires are now cut from 213976. I opened its page again today: Creative Commons 0, uploaded by Ears68, recorded with a
  "Tascam DR-05 at a V-8 horsepower festival".
- New art: four pickups and the oil drums. No maker's name, badge or lettering on them, and the door sign says Red Hollow Track Crew.
- No keys or personal data found in the repository.

## 2. Earlier findings

| From | Finding | Now |
|---|---|---|
| #5 N1 | Crowd slices replayed often | Fixed in 1d20a06 |
| #5 N2 | A long stall dips the sound | Fixed in 1d20a06, 20 s always lined up |
| #5 N3 | No test for slice timing | No unit test. The Verifier's check 34 measures repeats in the browser. Closed |
| #6 R1 | Wall hit louder than the engine with the gas off | Fixed. Tires and wall now go through one level that follows the engine's (`drivingSounds.ts:37`). The Verifier's numbers: 7.4 dB and 24 dB under |
| #6 N1 | Backfire source unclear | Fixed, see part 1 |
| #6 N2 | Loops out of step after a menu | Fixed. All loops start together, already at the right speed (`engine.ts:86`) |
| #6 N3 | Blip on coming back to the tab | Fixed. The gate shuts at once when the tab hides (`sound.ts:23`) |
| #6 N4 | No test for loops, pops, gate | No unit test. Check 34 covers the engine and the pause. Closed |
| #6 | No limit above 9,000 rpm | Fixed. The sound stops climbing at 9,600 (`engine.ts:10`) |
| #6 | Rapier license missing | Fixed |

## 3. The Artist's code (AC-1.30 to 1.42)

- **Cameras (1.33, 1.34):** the chase camera follows velocity and fades to the nose below about 7 m/s. It holds still when rolling backward, cuts
  on a reset, and uses real time steps. It stays 0.9 m inside the wall and 0.75 m above the ground, and the largest shake is 0.1 m, so
  neither limit can be broken. Shake comes only from hits and wheel travel. The view widens with speed. The helmet camera is sound.
- **Car motion (1.31, 1.32):** wheels, steering, travel and body lean all come from `RaceFrame`. Axles stay in their hubs. Paint, wheels and
  steering are put back for the garage and track views.
- **Light:** I worked out the lamp light at 13,114 places inside the wall. At least three poles reach every one, so the light math never
  divides by zero.
- **Dirt (1.35):** fixed number of pieces, dropped on a reset, stays in the world, hangs still on pause. See N1.
- **Screens (1.38, 1.39):** only the four items asked for, and a dash for no time yet. Pause and Settings go back to the right place. A clicked
  slider can't take the arrow keys a second time.
- **Hygiene:** the view never imports the core. No `any`, leftover `console.log` or empty catch in `src/` or `config/`.

## 4. Look (AC-1.44)

Nothing breaks a look guide line. At thumbnail size every driving picture is a sprint car on dirt at night. The slide reads as a slide, the
dirt comes mostly off the rear, the car has contact shadows, and the lap card and speed board fit the program and pit board style.

**Worst thing: the helmet view on Low.** See N2.

Limits: only one picture shows High in a drive. Turn One is the parked shot. The Low slide and the High slide both show lap 9.62 but
69 and 60 mph, so at least one was set up by hand. I judged looks from them, not driving. There was no picture of pause, Settings, F2 or F8.

## 5. F2 panel and F8 report (AC-1.17, 1.18)

- Nine sliders, all with plain names, the four required ones included. Each has one plain line on what the driver feels.
- Same paper, lettering, red and slider style as the game's own screens. No browser-default controls. Final look needs my own picture.
- Keys stay with the car after a click. Reset restores every slider. Copy says whether it worked.
- F8 uses default tuning, default help and the chase camera, and puts the player's camera, screen and drive back, also when stopped early.
- Not OK: R1.

## The Artist's three weak points

- **One supercharged V8 taped from a distance:** breaks no AC. AC-1.36 asks for CC0 recordings of a real V8, and this is one. How it sounds is
  for the owner.
- **A close pole looks too small in the chrome:** breaks no AC or look guide line. The reflection is taken once, from the middle of the oval.
- **Dust thinner on Low:** AC-1.35 still holds. At 27 and 60 mph on Low, the dust in front of the chase camera grows at every step from a small slide
  to a full one.

## Non-blocking

- **N1. Dirt vanishes in the air in slow spins (Artist, `src/view/race/dirt.ts:26`).** The limit of 1,300 clods and 130 puffs on Low is too small for the
  rate they are made at. At about 7 mph with the wheels spinning hard on loose clay, a clod lasts 0.21 s instead of 0.6 to 1.2 s, and 62% of the
  dust is lost. Both then disappear in front of the camera, and the clods stop increasing at about a quarter of a full slide. High does the same,
  a little later. At 27 mph on loose clay clods still go early in view, but almost no dust does. At 60 mph almost nothing shows. Bring rate and limit into line. I will look for popping at the CHECK.
- **N2. Helmet view on Low (Artist).** The gloves read as dark lumps instead of hands, the gauge rims are visibly many-sided, and the wing
  lettering is blurred. The guide's "hands on the wheel" is met, but only just.
- **N3. Graphics lost while driving (Lead to assign, `src/view/index.ts:33`).** The card covers the screen, but the car and the engine sound carry on
  behind it, because the app is never told. Pausing would be better.
- **N4. Unused code (Artist, `src/view/track/course.ts:12-35`).** Nothing calls `outAt`, `lapShareAt` or `placeOnLap`. Remove them, and the lap numbers above
  them.
- **N5. Log row (Artist).** The `track.glb` row doesn't mention the new pickups, drums and marker tires.

## For the owner

- O1. Does the engine sound right to someone who knows these cars?

## Left for the CHECK

My own pictures from a real drive on Low and High in both cameras, all the way round, plus pause, Settings, F2 and F8. A real controller has not
been tried by anyone. High's frame rate is reported, not judged.
