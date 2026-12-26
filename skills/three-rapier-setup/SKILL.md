---
name: three-rapier-setup
description: Project setup and working patterns for a three.js game with Rapier physics, Vite and TypeScript. Use when starting the project or adding physics, loading or loop code.
---

# three.js + Rapier setup

These versions were installed together and checked on Node 22 on Dec 25, 2026. Pin them exactly:
`three@0.188.0`, `@dimforge/rapier3d-compat@0.21.0`, `vite@8.4.6`, `vitest@5.1.2`, `typescript@7.1.2`.
Add `@types/three` at the closest matching version. Commit `package-lock.json`.

**Checked and working in plain Node**
- `await RAPIER.init()` once before use.
- `world.timestep = 1/120`, then `world.step()`. Two runs with the same inputs matched exactly.
- A part held by `JointData.fixed` comes free with `world.removeImpulseJoint(joint, true)`. That is
  how wings and wheels will break off.
- `world.takeSnapshot()` saves the physics state.

**Loop**
```
accumulator += min(frameTime, 0.1)
while (accumulator >= STEP) { core.step(readInput()); accumulator -= STEP }
view.draw(core.previous, core.current, accumulator / STEP)
```
Blend between the last two states when drawing, or motion will stutter.

**Layout**
```
src/core/    simulation only, runs in Node
src/shared/  types, car part names, the state the view reads
src/app/     start-up, input, loop, test lap
src/view/    Artist's: three.js, menus, audio
config/      tuning files
```

**Rules**
- `vite.config.ts` uses `base: './'` so the build works from a GitHub Pages subfolder.
- Load assets with relative paths through `import.meta.env.BASE_URL`.
- Turn on continuous collision detection for cars and loose parts.
- Use simple collision shapes (boxes, capsules, a few hulls). Never use the visible mesh for a moving body.
- Free three.js geometry, materials and textures when a race is torn down.
- Browsers block audio until the player presses something. Start it from the first button press.
- npm scripts: `dev`, `build`, `preview`, `typecheck`, `test`.
