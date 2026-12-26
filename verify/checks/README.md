# Verifier checks, stage 0

Written from the ACs, not from the game's code. Tools (Playwright, glTF reader) are installed outside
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
| `14-frame-rate.mjs --clone=<dir>` | 0.14; every other seat idle | yes, alone |
| `20-web-link.mjs --sha=<commit>` | 0.20, after the push | yes |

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
