# Sprint car game (working title)

A 3D winged sprint car racer on dirt, played in the browser. Built for the Ultimate AI Game Hackathon.

**Play:** https://samson1371.github.io/Sprint-Car-Game/

You need an up-to-date Chrome, Edge or Firefox with graphics acceleration on. There is nothing to install and no account.

## What's in it now

Stage 0 is a look test. You can see the car, the track and the menus, but you can't drive yet.

- **Garage:** spin the car, zoom in, and switch between three paint schemes.
- **Track:** a dirt oval at night, seen from the grandstand, low in the turn, and from inside the helmet.
- **Settings:** Low or High quality, and volume. Both are kept for next time. Start on Low if your computer has basic
  graphics.

## Controls

| To | Mouse | Keyboard | Controller |
|---|---|---|---|
| Move through a menu | Point | Arrow keys or Tab | D-pad or left stick |
| Choose | Click | Enter or Space | A |
| Go back | Click Back | Esc or Backspace | B |
| Turn the view in the garage | Drag | W A S D | Right stick |
| Zoom in the garage | Wheel | E in, Q out (or + and -) | Right trigger in, left trigger out |

The buttons are named as on an Xbox-style controller. Your browser may keep the sound off until you press a key or click.

## Run it yourself

You need Node 22 or newer.

```
npm ci
npm run dev
```

`npm run build` makes the finished site in `dist/`. `npm run typecheck` and `npm test` check the code. Every push to `main`
runs those checks and then publishes the game.

## How it's put together

TypeScript, [three.js](https://threejs.org) and Vite. The game calls no outside service while it runs.

- `src/app/`: start-up, input and saved settings
- `src/view/`: everything you see and hear
- `src/shared/view.ts`: the one agreement between the two
- `src/core/`: where the driving will go
- `tools/blender/`: Python scripts that build the car, garage and track in Blender
- `docs/ASSETS.md`: where every asset came from, with its license
- `mandates/`, `skills/`, `specs/`: how the AI seats work, and what each stage has to deliver

## How AI was used

Five Claude Opus 5.6 seats in Claude Code, working together through Band, planned, built and checked the game: Lead,
Developer, Artist, Reviewer and Verifier. The owner sets the goals, supplies the real car specs, judges the look and
decides when a stage is done. The full list of tools, and what was reused, is in [docs/AI-USE.md](docs/AI-USE.md).

The cars, numbers, sponsors and track are made up. Any likeness to a real team, driver, sponsor or track is not intended.
