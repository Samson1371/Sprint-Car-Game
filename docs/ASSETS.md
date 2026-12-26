# Asset log

Every file in `public/` has a row here. See `skills/asset-log/SKILL.md`.

| File | What it is | Made by | Tool and plan | License / proof | Date |
|---|---|---|---|---|---|
| `public/models/car.glb`, `public/models/car-low.glb` | Winged sprint car, 22 named parts, High and Low | Artist seat (Claude Opus 5.6) | Our script `tools/blender/build_car.py` in Blender 5.3; packed with glTF Transform (MIT) by `tools/blender/pack.mjs` | Original work, ours. No outside model or texture used | 2026-12-25 |
| `public/textures/livery-0.webp`, `livery-1.webp`, `livery-2.webp` and their `-low` copies | Three paint schemes: 63J, 7T, 29H. All numbers, names and sponsors are made up | Artist seat (Claude Opus 5.6) | Drawn by our code, `tools/blender/livery/liveries.js`, in headless Chrome | Original work, ours. Lettering set in Alfa Slab One, Racing Sans One, Passion One, Kaushan Script, Bowlby One and Barlow Condensed, all SIL Open Font License 1.1, from https://github.com/google/fonts/tree/main/ofl | 2026-12-25 |
| `public/textures/detail.webp`, `clay.webp`, `groove.webp` | Mud and scratch mask, clay surface, racing groove | Artist seat (Claude Opus 5.6) | Generated from noise by our code, `tools/blender/textures.mjs` | Original work, ours | 2026-12-25 |
