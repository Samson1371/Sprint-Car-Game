# Verifier checks, stage 0

Written from the ACs, not from the game's code. Tools (Playwright, glTF reader) are installed outside
the game in `../sprint-scratch/verifier`, beside the game folder; set `VERIFIER_HOME` to use another folder.
To rebuild that folder: `npm install --save-exact playwright-core@1.66.1 pngjs@7.0.0 three@0.188.0
@gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 meshoptimizer@1.3.0 draco3dgltf@1.5.9`.

Ask the Lead for the machine before any script marked heavy. Run in this order:

| Script | ACs | Heavy |
|---|---|---|
| `01-clean-build.mjs --sha=<commit>` | 0.1; prints the `--clone` folder for the rest | yes |
| `02-car-parts.mjs --clone=<dir>` | 0.7, on `car.glb` and `car-low.glb` | no |
| `03-assets.mjs --clone=<dir>` | 0.17, file rows only | no |
| `10-views.mjs --clone=<dir> --sha=<commit>` | 0.2, 0.5, 0.11, 0.13 picture, 0.15, 0.16; parts of 0.6, 0.9 | yes |
| `11-input.mjs --clone=<dir> [--only=<part>]` | 0.3; parts: `mouse keyboard controller switching` | yes |
| `12-settings.mjs --clone=<dir>` | 0.4, 0.13 sound | yes |
| `13-garage-camera.mjs --clone=<dir>` | 0.8 | yes |
| `15-rough-play.mjs --clone=<dir>` | 0.3, 0.16 under rough handling; dev and preview scripts | yes |
| `14-frame-rate.mjs --clone=<dir>` | 0.14; every other seat idle | yes, last |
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
- `14-frame-rate.mjs --half` repeats the test at half resolution, to tell a slow graphics chip from slow code.

Self-test: `selftest/make.mjs [--break=<name>]` makes a small stand-in game, right or broken on purpose.
`selftest/pure.mjs` tests everything that needs no browser. Faults: `part pivot wing chord overhang nose tire parent asset` (scripts 02
and 03), `outside missing paint quality` (10), `pad forget` (11), `saved forget silent` (12),
`floor through` (13). Browser faults can be joined with commas to test several in one run.
