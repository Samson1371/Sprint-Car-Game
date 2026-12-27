# core

The race simulation. It runs in plain Node with no screen, so it never imports three.js, the DOM or audio.
`tests/boundaries.test.ts` enforces that.

`index.ts` is the way in. One step is 1/120 of a second.

| Name | What it does |
|---|---|
| `await loadPhysics()` | Loads the physics engine. Once, before the first drive |
| `new Simulation({ seed, steeringHelp, tuning })` | A drive, with the car where Drive places it. `steeringHelp` is 0 to 1, and the game's default is in `config/settings.ts`. `tuning` can be left out. It is what `defaultTuning()` in `config/tuning.ts` returns, with any of the numbers changed: 1 is the car as it ships |
| `simulation.step(input)` | One step. `createDriverInput()` makes the input: `steer` -1 to 1 (positive is left), `gas` and `brake` 0 to 1, plus held `keys`, which go through the player's own key ramp: a tap is a small correction, holding builds up to full steering, and steering into a slide is quick |
| `simulation.frame` | The `RaceFrame` after the last step. The same object every time, so copy what you keep |
| `simulation.reset()` | R. Lets go of the keys too: one still held counts from zero, as a new press |
| `simulation.steeringHelp`, `simulation.tuning` | Set either one at any time. The next step uses it |
| `simulation.recoveries` | Times the car went bad and was put back by itself. Should stay 0 |
| `simulation.dispose()` | Frees the physics engine's memory at the end of a drive |
| `new TestDriver()` | The F8 driver. Before each step, `driver.drive(simulation.frame, input)` fills in `input` |
| `new Beginner(seed)` | A first-timer on the keys. Used the same way. Returns true when they press R |

```ts
await loadPhysics()
const simulation = new Simulation({ seed: 1, steeringHelp: 0.8 })
const driver = new TestDriver()
const input = createDriverInput()
for (let i = 0; i < 60 / STEP; i++) {
  driver.drive(simulation.frame, input)
  simulation.step(input)
}
```

| Folder or file | What is in it |
|---|---|
| `car/` | The forces on the car: tires, engine and axle, wings, steering, and what steering help does. `straightHands.ts` keeps the car straight while nobody steers. In a turn it waits until the turn has eased off, and between short presses it leaves the turn alone |
| `track/` | The shape and height of the ground, the kinds of dirt, the wall and other solid things |
| `drivers/` | The automatic drivers |
| `laps.ts` | The lap clock, and which laps count |

The numbers behind all of it are in `config/`: `car.ts`, `help.ts`, `controls.ts`, `track.ts`, `drivers.ts` and `tuning.ts`.

`npm run bots` sends 200 bots around for a minute each (AC-1.20). `npm test` runs a few of them.

`track/heights.json` is taken out of `public/models/track.glb` by `npm run track-data`. Run it again when the model changes.
