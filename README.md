# Sprint car game (working title)

A 3D winged sprint car racer on dirt, played in the browser. Built for the Ultimate AI Game Hackathon.

**Play:** https://samson1371.github.io/Sprint-Car-Game/

You need an up-to-date Chrome, Edge or Firefox with graphics acceleration on. There is nothing to install and no account.

## What's in it now

Stage 1 is the first drive: you, a winged 410 sprint car and an empty dirt track at night. Heat race, on the menu, puts you at the back of a five-lap race against three other cars.

- **Drive:** slide the car around Red Hollow Speedway and beat your best lap. The dirt is tacky at the bottom, slicker in
  the middle and loose by the wall. Lift to step the back out, then steer with the gas.
- **Garage:** spin the car, zoom in, and switch between four paint schemes: 63J, 84Q, 29H and 5B.
- **Track:** a dirt oval at night, seen from the grandstand, low in the turn, and from inside the helmet.
- **Settings:** Low or High quality, volume, and steering help from 0 to 100%. All are kept for next time. Start on Low if
  your computer has basic graphics. Turn the steering help down when you want to catch every slide yourself.
  With help on, the car also holds straight when you let go of the steering.

## Controls

Driving:

| To | Keyboard | Controller |
|---|---|---|
| Steer | Left and Right, or A and D | Left stick |
| Gas | Up or W | Right trigger |
| Brake | Down, S or Space | Left trigger |
| Change camera, chase or helmet | C | Y |
| Put the car back on the track | R | X |
| Pause | Esc | Start |
| Tear off a dirty visor | T | Left bumper |
| Enter the trailer when in position | E | A |
| Stage a push vehicle | P | Back / View |
| Open the tuning panel | F2 | |
| Run the 60-second test lap and get a report | F8 | |

There are no gears, so there is no reverse. If you stop nose-first against the wall, press R.

Menus and garage:

| To | Mouse | Keyboard | Controller |
|---|---|---|---|
| Move through a menu | Point | Arrow keys or Tab | D-pad or left stick |
| Choose | Click | Enter or Space | A |
| Go back | Click Back | Esc or Backspace | B |
| Turn the view in the garage | Drag | W A S D | Right stick |
| Zoom in the garage | Wheel | E in, Q out (or + and -) | Right trigger in, left trigger out |

On a phone or tablet, buttons appear on screen while you drive: gas and brake on the left, steering on the right, and
pause, camera, reset, push and swap in the middle. Gas works like a pedal: a touch is light throttle, and sliding
your thumb up presses it further. Swap trades the two sides over. Hold the phone sideways. Menus work by tapping.

The buttons are named as on an Xbox-style controller. Your browser may keep the sound off until you press a key or click.

## Run it yourself

Use Node 22.12 or later within Node 22, Node 24, or Node 26 and newer. The locked Vitest does not support Node 23 or 25. CI uses Node 22.

```
npm ci
npm run dev
```

`npm run build` makes the finished site in `dist/`. Run `npm run typecheck`, `npm test`, `npm run bots`, and
`npm run check:assets` for the checks. The asset check verifies file rows, not their legal provenance or runtime-generated assets;
those still need human review. Pull requests run these checks and build without deployment. A push to `main` or a manual publish
runs the same validation, then deploys its validated build to GitHub Pages only if it passes.

## How it's put together

TypeScript, [three.js](https://threejs.org), [Rapier](https://rapier.rs) physics and Vite. The game calls no outside service while it runs.

- `src/app/`: start-up, input, saved settings, the tuning panel and the test lap
- `src/view/`: everything you see and hear
- `src/shared/view.ts`: the one agreement between the two
- `src/core/`: the driving: tires, wings, engine, track surface, walls and laps, at 120 steps a second
- `config/`: the numbers behind the car, the track and the steering help
- `tools/blender/`: Python scripts that build the car, garage and track in Blender
- `tools/audio/`: scripts that cut the game's sounds from free recordings
- `docs/ASSETS.md`: where every asset came from, with its license
- `mandates/`, `skills/`, `specs/`: how the AI seats work, and what each stage has to deliver

## How AI was used

Five Claude Opus 5.6 seats in Claude Code, working together through Band, planned, built and checked the game: Lead,
Developer, Artist, Reviewer and Verifier. The owner sets the goals, supplies the real car specs, judges the look and
decides when a stage is done. The full list of tools, and what was reused, is in [docs/AI-USE.md](docs/AI-USE.md).

The cars, numbers, sponsors and track are made up. Any likeness to a real team, driver, sponsor or track is not intended.
