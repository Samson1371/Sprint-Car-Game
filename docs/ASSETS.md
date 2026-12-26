# Asset log

Every file in `public/` has a row here. See `skills/asset-log/SKILL.md`.

| File | What it is | Made by | Tool and plan | License / proof | Date |
|---|---|---|---|---|---|
| `public/models/car.glb`, `public/models/car-low.glb` | Winged sprint car with driver, 22 named parts, High and Low | Artist seat (Claude Opus 5.6) | Our script `tools/blender/build_car.py` in Blender 5.3; packed with glTF Transform (MIT) by `tools/blender/pack.mjs` | Original work, ours. No outside model or texture used | 2026-12-25 |
| `public/models/track.glb` | The oval, wall, fence, grandstand, crowd, poles, signs and pits, with baked light | Artist seat (Claude Opus 5.6) | Our script `tools/blender/build_track.py` in Blender 5.3, light baked with Cycles; packed with `tools/blender/pack.mjs` | Original work, ours. The track and its name are made up | 2026-12-25 |
| `public/models/garage.glb` | The race shop, with baked light | Artist seat (Claude Opus 5.6) | Our script `tools/blender/build_garage.py` in Blender 5.3; packed with `tools/blender/pack.mjs` | Original work, ours | 2026-12-25 |
| `public/textures/livery-0.webp`, `public/textures/livery-1.webp`, `public/textures/livery-2.webp` | Three paint schemes: 63J, 84Q, 29H. All numbers, names and sponsors are made up | Artist seat (Claude Opus 5.6) | Drawn by our code, `tools/blender/livery/liveries.js`, in headless Chrome | Original work, ours. Lettering set in Alfa Slab One, Racing Sans One, Passion One, Kaushan Script, Bowlby One and Barlow Condensed, all SIL Open Font License 1.1, from https://github.com/google/fonts/tree/main/ofl | 2026-12-25 |
| `public/textures/world.webp`, `public/textures/world-low.webp` | Wall signs, billboards, haulers, scoreboard, wood, tin and concrete. All names are made up | Artist seat (Claude Opus 5.6) | Drawn by our code, `tools/blender/livery/world.js`, in headless Chrome | Original work, ours. Lettering set in the fonts above plus Oleo Script and Cabin Sketch, all SIL Open Font License 1.1, from https://github.com/google/fonts/tree/main/ofl | 2026-12-25 |
| `public/textures/trees.webp`, `public/textures/fence.webp` | Tree line and chain-link | Artist seat (Claude Opus 5.6) | Drawn by our code, `tools/blender/livery/world.js`, in headless Chrome | Original work, ours | 2026-12-25 |
| `public/textures/track-light.webp`, `public/textures/track-light-low.webp` | Baked light on the ground | Artist seat (Claude Opus 5.6) | Baked by `tools/blender/build_track.py` in Blender 5.3; saved by `tools/blender/pack-light.mjs` | Original work, ours | 2026-12-25 |
| `public/textures/detail.webp`, `public/textures/clay.webp`, `public/textures/groove.webp`, `public/textures/thrown.webp`, `public/textures/tire.webp`, `public/textures/tire-low.webp` | Scratches and grain, clay surface, racing groove, thrown clay and dents, tire tread and sidewall | Artist seat (Claude Opus 5.6) | Generated from noise by our code, `tools/blender/textures.mjs` | Original work, ours | 2026-12-25 |
| `public/audio/ambience.webm`, `public/audio/ambience.m4a` | 24 second night-at-the-track loop: crowd, crickets, generator, one far-off engine | Artist seat (Claude Opus 5.6) | Generated from maths by our code, `tools/audio/ambience.mjs`; encoded with FFmpeg | Original work, ours. No recording used | 2026-12-25 |
| `public/fonts/LeagueGothic.ttf` with `public/fonts/LeagueGothic-OFL.txt` | Headline lettering in the menus | The League Gothic Project Authors | Downloaded unchanged | SIL Open Font License 1.1, https://github.com/google/fonts/tree/main/ofl/leaguegothic | 2026-12-25 |
| `public/fonts/BarlowCondensed-SemiBold.ttf`, `public/fonts/BarlowCondensed-Bold.ttf` with `public/fonts/BarlowCondensed-OFL.txt` | Small lettering in the menus | The Barlow Project Authors | Downloaded unchanged | SIL Open Font License 1.1, https://github.com/google/fonts/tree/main/ofl/barlowcondensed | 2026-12-25 |
| `public/fonts/CoveredByYourGrace.ttf` with `public/fonts/CoveredByYourGrace-OFL.txt` | Chalk lettering on the pit board | Kimberly Geswein | Downloaded unchanged | SIL Open Font License 1.1, https://github.com/google/fonts/tree/main/ofl/coveredbyyourgrace | 2026-12-25 |

## Made by code while the game runs

Nothing here is loaded from a file. All of it is our own work, made by the Artist seat (Claude Opus 5.6) on 2026-12-25.

| Where | What it makes |
|---|---|
| `src/view/track/roost.ts` | Thrown clay and dust |
| `src/view/track/glare.ts` | Glow round the lamps and the shafts of light under them |
| `src/view/track/surfaces.ts` | Clay, soil, sky and stars, fence and crowd shading |
| `src/view/track/carShadow.ts`, `src/view/track/carLight.ts` | The car's shadows on the ground, and what its paint reflects |
| `src/view/garage/garageScene.ts` | Garage floor stains and joints |
| `src/view/car/carMaterial.ts` | Clay, dust, scuffs and dents on the car, and the tires' squat and wrinkles |
| `src/view/ui/overlay.css` | Program paper, pit board and helmet edge |
