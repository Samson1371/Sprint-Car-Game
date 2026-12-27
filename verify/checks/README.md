# Verifier checks

Written from the ACs, not from the game's code. Stage 0 first, then stage 1. Tools (Playwright, glTF reader) are installed outside
the game in `../sprint-scratch/verifier`, beside the game folder; set `VERIFIER_HOME` to use another folder.
To rebuild that folder: `npm install --save-exact playwright-core@1.66.1 pngjs@7.0.0 three@0.188.0
@gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 meshoptimizer@1.3.0 draco3dgltf@1.5.9`.

Ask the Lead for the machine before any script marked heavy. For CHECK attempt 2 the Lead wants the clean build and
`14-frame-rate.mjs` first, then 16 and the helmet check of 10 on the self-test stand-in, then the game:

| Script | ACs | Heavy |
|---|---|---|
| `01-clean-build.mjs --sha=<commit>` | 0.1; prints the `--clone` folder for the rest | yes |
| `02-car-parts.mjs --clone=<dir>` | 0.7, 0.25 height and angle, on `car.glb` and `car-low.glb` | no |
| `04-top-wing.mjs --clone=<dir>` | 0.25 braces, slider, clearances, on both models | no |
| `03-assets.mjs --clone=<dir>` | 0.17, file rows only | no |
| `10-views.mjs --clone=<dir> --sha=<commit>` | 0.2, 0.5, 0.11, 0.13 picture, 0.15, 0.16, 0.25 helmet view; parts of 0.6, 0.9 | yes |
| `11-input.mjs --clone=<dir> [--only=<part>]` | 0.3; parts: `mouse keyboard controller switching` | yes |
| `12-settings.mjs --clone=<dir>` | 0.4, 0.13 sound | yes |
| `13-garage-camera.mjs --clone=<dir>` | 0.8 | yes |
| `16-failed-loads.mjs --clone=<dir> [--only=<part>]` | 0.13, 0.16 with files or WebGL missing; parts: `first graphics high` | yes |
| `17-card-buttons.mjs --clone=<dir> [--only=<part>]` | 0.3 on the failure cards: mouse, Enter, Space, Tab, controller, held buttons; the menu behind stays still; parts: `download lost graphics` | yes |
| `18-failed-start.mjs --clone=<dir>` | 0.3 on the plain text page; 0.16, the original error stays in the console | yes |
| `15-rough-play.mjs --clone=<dir>` | 0.3, 0.16 under rough handling; dev and preview scripts | yes |
| `14-frame-rate.mjs --clone=<dir>` | 0.14; every other seat idle. `--views=menu,garage` repeats views that a hand on the mouse spoiled | yes, alone |
| `20-web-link.mjs --sha=<commit>` | 0.20, after the push | yes |

## Stage 1

Checked against PLAN.md at 220a714. The old scripts still run; 01, 10, 11, 12 and 20 are changed where stage 1 replaces an AC.

| Script | ACs | Heavy |
|---|---|---|
| `30-physics.mjs --clone=<dir>` | 1.1 to 1.6, 1.9, 1.11 on `src/core` in Node | no, 20 s |
| `31-ground-wall.mjs --clone=<dir> [--only=<part>]` | 1.10, 1.12, 1.13, touches reported for 1.37; parts: `ground wall rub brush hard solids reset`. `--speed=26` for one rub | no, 10 s each |
| `32-bots.mjs --clone=<dir> [--only=<part>]` | 1.5, 1.8, 1.16, 1.19, 1.20; parts: `beginner test laps bots`. `--share=0.1` for a small batch, `--run=wild:17` to replay one | only `bots` in full |
| `33-sound-files.mjs --clone=<dir>` | 1.30 on the files | no, 10 s |
| `34-running-mix.mjs --clone=<dir> [--only=<part>]` | 1.30, 1.36, 1.37 on what is played; parts: `background plan drive` | yes, 5 min |
| `35-drive.mjs --clone=<dir> [--only=<part>]` | 1.1, 1.2 real time, 1.13 to 1.16, 1.21; parts: `start controls pause lap hook` | yes |
| `36-panel-testlap.mjs --clone=<dir> --sha=<commit> [--only=<part>]` | 1.17, 1.18, 1.2 with slow frames; parts: `panel testlap` | yes |
| `37-car-camera.mjs --clone=<dir> [--only=<part>]` | 1.31 to 1.35, 1.41; parts: `paint parts chase helmet dirt` | yes |
| `38-screens.mjs --clone=<dir> [--only=<device>]` | 1.39, 1.9 after a reload; `mouse keyboard controller` | yes |
| `39-drive-frame-rate.mjs --clone=<dir>` | 1.40; `--high` for 1.41, reported only; `--one` for a single early run on Low, not judged | yes, alone |
| `40-first-seconds.mjs --clone=<dir> [--only=<part>]` | 1.41, 1.42 right after the load and a change of quality: long frames, flashes, and the same helmet picture however the game got there; parts: `times flash same` | yes |
| `41-pad-freeze.mjs --clone=<dir>` | 0.3, information: a controller that goes by the clock presses B while a new quality is drawn | yes |
| `42-keys.mjs --clone=<dir> --only=<part>` | 1.7, 1.50 to 1.55, 1.57; parts: `spin spin0 reset straight taps build letgo turntaps catch hold grip`. Run about four side by side | no, 2 min in all |
| `43-round1-car.mjs --clone=<dir>` | 1.46 to 1.48 on both models and the simulation | no, 1 min |
| `44-pictures.mjs --clone=<dir>` | 1.56, the helmet view for 1.48, and the mud cover for 1.47 from my own spot | yes, under a minute |
| `45-keyboard.mjs --clone=<dir> [--only=<part>]` | the built game in Chrome on real key events, held and tapped: 1.7, 1.8, 1.50 to 1.52, 1.54, 1.57; parts: `start straight taps corner reset slide beginner`. 32 and 42 judge the exact numbers | yes, 7 min |
| `20-web-link.mjs --sha=<commit>` | 0.20 and 1.45, after the push | yes |

AC-1.42 (no errors) is a row in every browser script. AC-1.38, 1.43 and 1.44 are the Reviewer's.

How they work, and what they can't tell:
- `core.mjs` is the only file that knows the names in `src/core/README.md`. My drivers, lap counter, track shape and ways of
  reading the car are my own (`drivers.mjs`, `track.mjs`) and come from the contract and `track.glb`, not from the game's code.
- Wing load is read only within 6 m of x = 0 on the front straight, at three speeds. The changing banking adds load elsewhere.
- AC-1.4 freezes the driver's own stick, not the front wheels, because the help moves those. It uses only slides that stay within 2.5 degrees
  when nothing changes.
- `32 --only=beginner` judges seeds 1 to 10. Laps finished, swings across the track (4 m or more, then back), spins and R over 40 seeds are
  only reported.
- AC-1.6 is measured at 40 m/s, or at the test driver's top speed if the car can't reach 40. That speed is reported.
- Lap clock against real time: a drawn frame over 0.1 s counts as 0.1 s, because the game drops the rest on purpose. Those frames
  are listed. A loss with no long frame is a FAIL.
- A bot run fails if the simulation had to put a bad car back by itself (`recoveries`).
- The engine's power can't be proved by driving: the tires slip first. 30 only shows it is never more than 900 hp allows.
- The beginner uses keys only, sees the car 0.25 s late, and presses R when lost for 2 s.
- Round 1 (42): keys only, help 80%, against PLAN.md at 24eb262 and the Lead's rulings on tasks #1 to #3. The stick is used only to bring the car to where a test starts.
  - AC-1.7: the hold is 1.5 s, then left is let go with the gas still held for 1 s. It stops at the first touch. Without help it must
    spin from 3, 5 and 6 m/s at all six places. A run is left
    out only if it touches something first while already over 45 degrees sideways, and 15 of 18 must be left. The highest speed at each is reported beside 257ab01's.
  - AC-1.51 is judged in the lanes a car starts in or is put back in by R. Other lanes are reported. A stop less than 10 m out of the turn,
    or more than 2 degrees off the track's direction, must stay within 1 m and 3 degrees (PLAN.md assumption 16). Three straight stops must be left.
  - AC-1.52: hands off for 1 s before the tap, so the straight only just has room. The script tries several ways through the turn and takes
    the first that is at 27 m/s and slides under 4 degrees when the tap is due. The build-up is timed at help 0 on the front wheels.
    A press is judged against 5 degrees where the same drive without it stays within 2, else it may add 3 (assumption 17). 12 of 16 must be the first kind.
  - AC-1.57: left is let go at the same speed and the same turning on every build (25, 27 and 31 degrees a second). 8 releases per speed,
    judged on the average. On 257ab01 the course changed 23.5, 18.4 and 18.8 degrees. The method and these numbers are fixed.
  - AC-1.50 also looks at the next half second: the front wheels take time to turn, so an old key can hide behind them for one step.
  - AC-1.53: the stick throws the car to 20 degrees off the gas, then keys steer into the slide until it stays under 5 degrees for half
    a second. 32 throws on the two straights. The average on 257ab01 was 1.208 s. The method and the number are fixed.
  - AC-1.54 passes if one of four keys-only drivers does it in all 10 turns, as on 257ab01. 2 degrees the other way counts as a swap.
  - "Front wheels only, no force of its own" can't be shown by driving. The Reviewer reads it. 42 shows the wheels stand straight at rest.
- Round 1 (43): the tire is taken as the shape it makes while it spins, so any angle of the wheel counts. Good to about 2 mm.
- Pops count only on lifts where the engine is still over 3000 rpm 0.6 s later. After wheelspin it falls to idle too soon.
- The wall gap is read only while the scrape signal rises or holds: it fades for a moment after the car has left the wall.
- A hit counts as under 45 degrees only if both the car's course and its nose are.
- Bots: stuck means it can't get 10 m away in 12 s on gas and steering, up to full gas, or can't after R. Only one stop may need R: the front edge of the
  car (0.91 m wide) within 0.4 m of the wall or a solid thing in the last second of trying, less than 45 degrees off square. 45 is
  AC-1.12's own number. At the wall the hit that brought it there must also have been 45 degrees or more; small bounces belong to the
  same hit. On the
  corner of a solid thing, pointing anywhere between its two faces counts as square. Beside the nose or against a wheel doesn't count. The script lists what those cars stood against, and how squarely.
- Bots, an old hit: more than 10 m along the wall after a hit, with no new touch, that hit still counts if the nose was in the wall at every
  step since. A car that left the wall and came back softly has no hit to show, and fails. The script lists every run this excused.
- Bots, extra time (PLAN.md assumption 18): a stopped car whose nose comes free from something on the infield within the 12 s has up to
  6 s from then to get away. Never at the wall, and R still gets 8 s. The script lists every run that used it. `--extra=0` turns it off.
  Proven on eef78e7 with the Developer's wild 39: fails without it, away at 12.1 s with it, and fails with it if the car then stands still.
- Track sound limits, all mine: no high tone less than 40 dB under the whole (the old chirps were 22 to 26), regularity under 0.25,
  no moment 4 dB over the usual level that comes back within a minute, hum 6 dB lower than stage 0.
- 34 runs the audio clock 30 times too fast to see half an hour of the track sound's pieces in a minute.
- Engine limits, all mine: pitch within 5% of the engine speed, 1.5 dB louder and 1 dB brighter on the gas, 1.5 knocks a second after
  a lift, no steady high tone. They show that it changes the right way. Whether it sounds like a sprint car is for the owner.
- Chase camera "low and close" is under 3 m up and 8 m away: my limits.
- Rubbing along the wall may take off, in one step, the speed into the wall plus 0.5 m/s (6 g). Friction can't take much more than
  what presses the car on, and the tires do at most 2.3 g. Anything over it is an edge that catches the car.
- Touches are found without the race state: by the car's speed toward the wall stopping short (over 6 g), and by the drawn car being
  as close to the drawn wall as it gets. Then the race state must show a hit or scrape. Speed toward the wall comes from the velocity,
  never from where the nose points, so rolling backward isn't a knock.
- 36 runs two test laps side by side, one with every choice changed and one from the menu on a slowed page. They must drive the same path.
- Not checked by a script: how the dirt looks and whether handling is fun. `LOOK` rows give the pictures.

Self-tests: `selftest/core/index.mjs` is a stand-in car with the same way in as `src/core`. Run 30 to 32 on it with
`--core=selftest/core --models=../../public/models`, and break it with `BREAK=<name>`: `mass onegrip pastline nohelp nowing openaxle
surface nan` (30), `wall wallpart nowall sticky fly sink ghosts ground noreset resetback seam silent` (31), `laps steersign nan sticky fly sink
nowall noreset` (32). `selftest/sound.mjs` proves the stage 0 loop fails, `selftest/pure-race.mjs` tests the engine, repeat and path rules,
`selftest/pure-view.mjs` the camera and wheel readings, `selftest/pure-car.mjs` the knock and nose-in rules.
42 and 43 are proven on 257ab01, where they must fail. AC-1.57 passes there and must fail on ba409dc. For the two others that pass there, `--tuning=steeringSpeed:0.5 --only=catch` and
`--tuning=rearGrip:1.3 --only=hold` must fail. `--tuning=rearGrip:1.3 --only=spin0` must fail too.

## All scripts

Each script takes `--out=<dir>` and writes a JSON file and screenshots there. Exit code 1 means a FAIL.
`LOOK` rows are not passed by a script: open the picture and decide.

- The browser scripts serve the build themselves at `http://127.0.0.1:4175/Sprint-Car-Game/`, with exact
  letter case, like GitHub Pages. Chrome's PID goes in `pids.log` in the tools folder.
- `probe.js` reads the camera, draw calls and sound from the browser's own graphics and audio calls, so
  those results do not depend on `window.__game`. It is off in the frame rate test.
- "Stays below 30 for 3 s" means six half seconds in a row, each averaging under 30.
- The pretend controller reports `mapping: 'standard'`; the game ignores any other kind.
- The camera's place is worked out from where the car's parts are drawn, so it needs at least four parts
  drawn as separate objects. If they are merged, the script says so and the pictures decide.
- Chrome holds sound until a key or click, so a player with only a controller hears nothing. Known limit.
- `14-frame-rate.mjs --high` measures High once, for information. `14-frame-rate.mjs --half` repeats the test at half resolution, to tell a slow graphics chip from slow code.
- The top wing's angle is read from its side boards, within half a degree. The foil's top skin is curved and reads steeper.
- Braces are judged by their two ends: the lower on the top skin, the upper on the side board and "just under" its top edge,
  which means 0.10 m below it at most. The end braces lean out past the foil, so skin under their whole length is not needed.
- Pieces closer than 0.005 m count as joined.
- "Doesn't block the helmet view" means no part of the wing within 25 degrees of straight ahead and under 5 degrees above
  level. Report the clear view above level too; under 15 degrees goes to the Lead with a picture and is not a FAIL.
- The Lead accepted these three limits on task #11.
- `16-failed-loads.mjs` finds out which files the start and High really ask for, then blocks them one at a time.

Self-test: `selftest/make.mjs [--break=<name>]` makes a small stand-in game, right or broken on purpose.
`selftest/pure.mjs` tests everything that needs no browser. Faults: `part pivot wing chord overhang nose tire parent asset` (scripts 02
and 03), `angle height brace endbrace endfoot fifth bent lowbrace loose slider cage` (02 and 04), `outside missing paint quality` (10),
`pad forget` (11), `saved forget silent` (12), `floor through` (13), `stuck blank plain cause endless stayhigh quiet` (16), `mouseonly nospace notab nopad leak repeat once` (17). Script 18 has no
stand-in: its proof is the attempt 2 build, 8a3612e, where the plain page must fail for every device. Browser faults can be joined with commas to test several in one run.
