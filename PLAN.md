# Plan

## Stage 0: look test

Spec: the owner's job message of 2026-12-25 (quoted by item number below). Goal, in the owner's words: "I open the web
link and can tell what this game will look like. No driving, no physics, no race."
Deadline for READY TO PLAY: Sunday, December 27, 2026, 6:00 PM Central.

### Acceptance criteria

| AC | What must be true | Build | Check | Spec |
|---|---|---|---|---|
| AC-0.1 Project | Vite + TypeScript + three.js at the versions in the three-rapier-setup skill, that skill's folder layout, npm scripts `dev build preview typecheck test`. A clean clone passes `npm ci`, `typecheck`, `test`, `build`. Rapier is not installed. | Developer | Verifier | Rules: set up first |
| AC-0.2 Subfolder | The build runs from `/Sprint-Car-Game/` with every file loading and no request to any outside host. | Developer | Verifier | Rules: subfolder |
| AC-0.3 Input | Mouse, keyboard and a standard controller can each, alone, reach and use every control on every screen, and go back. Switching between them works at any time. | Developer | Verifier | 1 |
| AC-0.4 Settings kept | Quality (Low, High) and volume are kept after a reload. Bad or missing saved data falls back to defaults without an error. | Developer | Verifier | 5 |
| AC-0.5 Test hook | `window.__game` gives ready flag, screen, camera, paint scheme, settings, build id, graphics card name, frame times, draw calls and triangles, and can jump to any screen, camera or scheme. | Developer | Verifier | needed to check the rest |
| AC-0.6 Main menu | Race program and pit board style over a live 3D shot of the track at night. Items in order: Drive, Garage, Track, Settings. Drive is visibly off and says "Coming in stage 1". The selected item is obvious. Short build id shown. Readable at 1280x720. | Artist | Reviewer | 1 |
| AC-0.7 Car | One winged sprint car in full 3D, built from the separate parts in docs/CAR-CONTRACT.md with matching names, sizes and parenting. | Artist | Verifier (parts), Reviewer (look) | 2 |
| AC-0.8 Garage | The car can be spun and zoomed with mouse, keyboard and controller; the camera never goes through the car or floor. | Artist | Verifier | 2 |
| AC-0.9 Paint | Three original schemes to switch between, with made-up numbers and sponsors. | Artist | Reviewer | 2 |
| AC-0.10 Track | Dirt oval at night: banked clay, wall, fence, bleachers, flag stand, light poles with real pools of light. | Artist | Reviewer | 3 |
| AC-0.11 Views | Three camera views: from the grandstand, low in the middle of a turn, and from inside the helmet. | Artist | Verifier | 3 |
| AC-0.12 Action shot | In the turn view the car is sideways with dirt coming off the right rear. | Artist | Reviewer | 4 |
| AC-0.13 Settings screen | Low and High quality, and volume. Quality changes the picture; volume changes a sound you can hear. | Artist | Verifier | 5 |
| AC-0.14 Low speed | Low averages 30 frames a second or better on this laptop at 1280x720 in each of: menu, garage, grandstand, turn, helmet. 20 s each after 5 s of warm-up, middle of three runs. Slowest 1% is reported, not gated. | Artist (Developer if game code is the cause) | Verifier | Rules |
| AC-0.15 High | High loads and draws correctly in the same five views. Speed not judged. | Artist | Verifier, Reviewer | Rules |
| AC-0.16 Console | No console errors, page errors or failed requests on any screen, Low or High. | Both | Verifier | Rules |
| AC-0.17 Assets | Every file in `public/` has a row in docs/ASSETS.md. Nothing copied from other games or real teams. | Artist | Reviewer | Rules |
| AC-0.18 Honest report | Anything that looks unfinished is named in the builder's report. | Both | Reviewer | Rules |

### Assumptions

1. Rapier is left out until stage 1 ("Physics is not needed yet"). The layout leaves its place.
2. Volume needs something to control, so there is one quiet, original track-ambience loop and nothing more.
3. Sideways means: the oval runs counterclockwise, the nose points toward the infield, front wheels steered right.
4. "Real pools of light" can be baked. The lights never move.
5. The posed car is a still car; dust and flags may move.
6. The menu may show the same posed car in its track shot.

### Cut order if time runs short

Third paint scheme, helmet view, bleacher detail. Never the car's quality or the lighting.

### Owner questions (asked at READY TO PLAY)

1. Does the car look like a real sprint car? What's off?
2. Does the track look like a real Saturday night?
3. Which paint scheme do you like best?
4. Does the menu fit the game?
