# core

The race simulation. It runs in plain Node with no screen, so it never imports three.js, the DOM or audio.
`tests/boundaries.test.ts` enforces that.

`index.ts` is the way in. One step is 1/120 of a second.

| Name | What it does |
|---|---|
| `new Simulation()` | A drive, with the car where Drive places it |
| `simulation.step(input)` | One step. `createDriverInput()` makes the input: analog steering (positive is left), gas and brake, plus held keys |
| `simulation.frame` | The `RaceFrame` after the last step |
| `simulation.reset()` | R |

`track/heights.json` is taken out of `public/models/track.glb` by `npm run track-data`. Run it again when the model changes.
