# Asset log

Every file in `public/` has a row here. See `skills/asset-log/SKILL.md`.

| File | What it is | Made by | Tool and plan | License / proof | Date |
|---|---|---|---|---|---|
| `public/models/car.glb`, `public/models/car-low.glb` | Winged sprint car with driver, 22 named parts, High and Low. Top wing at 22 degrees on a slider, with braces. Nose wing at 30 degrees, with side boards arched over the tires. Left rear hub at +0.65 m, with a spun aluminum mud cover on the back of that wheel. Collars where bars enter the tail tank. Round gauge rims and steering wheel, and gloves with fingers and ribs in the suit's color, for the helmet view | Artist seat (Claude Opus 5.6) | Our script `tools/blender/build_car.py` and its `car` folder, in Blender 5.3; packed with glTF Transform (MIT) by `tools/blender/pack.mjs` | Original work, ours. No outside model or texture used | 2026-12-27 |
| `public/models/track.glb` | The oval, wall, fence, grandstand, crowd, poles, signs and pits, seven pickups (four on the infield, three in the pits), oil drums and the round marker tires along the inside edge, with baked light | Artist seat (Claude Opus 5.6) | Our script `tools/blender/build_track.py` and its `track` folder (people: `tools/blender/people.py`) in Blender 5.3, light baked with Cycles. The marker tires were remade and baked alone (`build_track.py --tires`) and put in by `tools/blender/swap_tires.mjs`. Their skin is a patch of `world.webp`, and the clay on them is mixed into the baked light; packed with `tools/blender/pack.mjs` | Original work, ours. The track and its name are made up | 2026-12-27 |
| `public/models/garage.glb` | The race shop, with baked light | Artist seat (Claude Opus 5.6) | Our script `tools/blender/build_garage.py` in Blender 5.3; packed with `tools/blender/pack.mjs` | Original work, ours | 2026-12-25 |
| `public/textures/livery-0.webp`, `public/textures/livery-1.webp`, `public/textures/livery-2.webp` | Three paint schemes: 63J, 84Q, 29H, with the gauge faces. The inside of the wing panels and the gauges are drawn larger for the helmet view. All numbers, names and sponsors are made up | Artist seat (Claude Opus 5.6) | Drawn by our code, `tools/blender/livery/liveries.js`, in headless Chrome | Original work, ours. Lettering set in Alfa Slab One, Racing Sans One, Passion One, Kaushan Script, Bowlby One and Barlow Condensed, all SIL Open Font License 1.1, from https://github.com/google/fonts/tree/main/ofl | 2026-12-27 |
| `public/textures/livery-3.webp` | 5B, the green and brown fourth paint scheme, with gauge faces; numbers, names and sponsors are made up | Antigravity (commit author; individual creator not recorded) | Added in `dd0510f` with the 5B scheme in `tools/blender/livery/liveries.js`; `tools/blender/livery/render.mjs` renders all four in headless Chrome and saves WebP using sharp | Original scheme using the same atlas and SIL Open Font License 1.1 fonts listed above; commit and scripts are the available provenance. The render has not been independently reproduced | 2026-12-28 |
| `public/textures/world.webp`, `public/textures/world-low.webp` | Wall signs, billboards, haulers, track crew pickups, scoreboard, tin, concrete and the skin of the marker tires. All names are made up | Artist seat (Claude Opus 5.6) | Signs, pickups and marker tires drawn by our code, `tools/blender/livery/world.js`, `trucks.js` and `tires.js`, in headless Chrome. Tin, siding, concrete and the wear over the signs come from CC0 pictures | Signs, pickups and marker tires: original work, no real make of truck, ours, lettering set in the fonts above plus Oleo Script and Cabin Sketch, all SIL Open Font License 1.1, from https://github.com/google/fonts/tree/main/ofl. Photos: Our edit of CC0 pictures; each source and link is in "Picture sources" below | 2026-12-27 |
| `public/textures/trees.webp` | Tree line | Artist seat (Claude Opus 5.6) | Drawn by our code, `tools/blender/livery/world.js`, in headless Chrome | Original work, ours | 2026-12-25 |
| `public/textures/fence.webp` | Chain-link | Artist seat (Claude Opus 5.6) | Saved by `tools/blender/livery/render-world.mjs` | Our edit of CC0 pictures; each source and link is in "Picture sources" below | 2026-12-25 |
| `public/textures/track-light.webp`, `public/textures/track-light-low.webp` | Baked light on the ground | Artist seat (Claude Opus 5.6) | Baked by `tools/blender/build_track.py` and its `track` folder (people: `tools/blender/people.py`) in Blender 5.3; saved by `tools/blender/pack-light.mjs` | Original work, ours | 2026-12-26 |
| `public/textures/detail.webp` | Grain and scratches | Artist seat (Claude Opus 5.6) | Mixed by our code, `tools/blender/textures.mjs` | Our edit of CC0 pictures; each source and link is in "Picture sources" below | 2026-12-25 |
| `public/textures/clay.webp`, `public/textures/clods.webp`, `public/textures/mud.webp` | Packed clay, loose dried clods, wet mud | Artist seat (Claude Opus 5.6) | Mixed by our code, `tools/blender/textures.mjs` | Our edit of CC0 pictures; each source and link is in "Picture sources" below | 2026-12-25 |
| `public/textures/grass.webp` | Infield grass and weeds | Artist seat (Claude Opus 5.6) | Mixed by our code, `tools/blender/textures.mjs` | Our edit of CC0 pictures; each source and link is in "Picture sources" below | 2026-12-25 |
| `public/textures/floor.webp` | Garage floor | Artist seat (Claude Opus 5.6) | Mixed by our code, `tools/blender/textures.mjs` | Our edit of CC0 pictures; each source and link is in "Picture sources" below | 2026-12-25 |
| `public/textures/metal.webp` | Brushed aluminum, dull steel and worn painted steel | Artist seat (Claude Opus 5.6) | Mixed by our code, `tools/blender/textures.mjs` | Our edit of CC0 pictures; each source and link is in "Picture sources" below | 2026-12-25 |
| `public/textures/sky.webp` | Night sky with the last of the dusk; also what the paint and chrome reflect | Artist seat (Claude Opus 5.6) | Mixed by our code, `tools/blender/textures.mjs` | Our edit of CC0 pictures; each source and link is in "Picture sources" below | 2026-12-25 |
| `public/textures/thrown.webp` | Thrown clay, spatter and dents | Artist seat (Claude Opus 5.6) | Mixed by our code, `tools/blender/textures.mjs`. Streaks and dents are generated from maths; spatter and lumps come from CC0 pictures | Our edit of CC0 pictures; each source and link is in "Picture sources" below | 2026-12-25 |
| `public/textures/tire.webp`, `public/textures/tire-low.webp` | Tire tread and sidewall. Our own tread, not traced | Artist seat (Claude Opus 5.6) | Mixed by our code, `tools/blender/textures.mjs`. Tread is generated from maths; rubber grain comes from a computer-made CC0 picture | Tread: original work, ours. Grain: our edit of CC0 pictures; each source and link is in "Picture sources" below | 2026-12-25 |
| `public/textures/tire-name.webp` | Tire sidewall lettering: our made-up name CLODHOPPER, and the sizes 85/8.0-15, 94/15-15 and 105/16.0-15. No other words | Artist seat (Claude Opus 5.6) | Letters drawn from scratch, stroke by stroke, by our code, `tools/blender/textures.mjs`. No font used | Original work, ours | 2026-12-25 |
| `public/textures/groove.webp` | Racing groove on the clay | Artist seat (Claude Opus 5.6) | Generated from maths by our code, `tools/blender/textures.mjs` | Original work, ours. No photo used | 2026-12-25 |
| `public/audio/crowd.webm`, `public/audio/crowd.m4a` | 57 seconds of a crowd of about a thousand people talking, no words to be made out | Recorded by eguobyte. Filtered by the Artist seat (Claude Opus 5.6) | Recording 360703 on Freesound, its 128 kbit MP3 copy. Treble taken off and levelled with FFmpeg by our script, `tools/audio/ambience.mjs` | CC0 1.0, https://freesound.org/s/360703/ (page opened 2026-12-26) | 2026-12-26 |
| `public/audio/far-cars.webm`, `public/audio/far-cars.m4a` | 100 seconds of race cars, filtered to sound a long way off | Recorded by DaleT92. Filtered by the Artist seat (Claude Opus 5.6) | Recording 260886 on Freesound, its 128 kbit MP3 copy. Treble taken off and levelled with FFmpeg by our script, `tools/audio/ambience.mjs` | CC0 1.0, https://freesound.org/s/260886/ (page opened 2026-12-26) | 2026-12-26 |
| `public/audio/engine.webm`, `public/audio/engine.m4a` | The V8: an idle, five loops flat out, five with the gas shut, and four backfires | Recorded by Ears68. Cut and reworked by the Artist seat (Claude Opus 5.6) | Recording 213976 on Freesound, a supercharged V8 at a burnout contest, recorded with a Tascam DR-05, its 128 kbit MP3 copy. Our script, `tools/audio/engine.mjs`, finds each firing of the engine, lays the firings out at five engine speeds, and adds overdrive and tone. The backfires are cut from the same engine flat out | CC0 1.0, https://freesound.org/s/213976/ (page opened 2026-12-26) | 2026-12-26 |
| `public/audio/wall.webm`, `public/audio/wall.m4a` | Metal scraping along concrete, and the car hitting the wall | Scrape and clang recorded by dslrguide, thump by mickyman5000. Mixed by the Artist seat (Claude Opus 5.6) | Recordings 321488 (a metal axe on a concrete slab), 321482 (a metal wheelbarrow) and 340539 (a car door) on Freesound, their 128 kbit MP3 copies. Filtered, slowed and mixed by our script, `tools/audio/wall.mjs` | All CC0 1.0, https://freesound.org/s/321488/, https://freesound.org/s/321482/ and https://freesound.org/s/340539/ (pages opened 2026-12-26) | 2026-12-26 |
| `public/fonts/LeagueGothic.ttf` with `public/fonts/LeagueGothic-OFL.txt` | Headline lettering in the menus | The League Gothic Project Authors | Downloaded unchanged | SIL Open Font License 1.1, https://github.com/google/fonts/tree/main/ofl/leaguegothic | 2026-12-25 |
| `public/fonts/BarlowCondensed-SemiBold.ttf`, `public/fonts/BarlowCondensed-Bold.ttf` with `public/fonts/BarlowCondensed-OFL.txt` | Small lettering in the menus | The Barlow Project Authors | Downloaded unchanged | SIL Open Font License 1.1, https://github.com/google/fonts/tree/main/ofl/barlowcondensed | 2026-12-25 |
| `public/fonts/CoveredByYourGrace.ttf` with `public/fonts/CoveredByYourGrace-OFL.txt` | Chalk lettering on the pit board | Kimberly Geswein | Downloaded unchanged | SIL Open Font License 1.1, https://github.com/google/fonts/tree/main/ofl/coveredbyyourgrace | 2026-12-25 |
| `public/licenses/three-LICENSE.txt`, `public/licenses/meshoptimizer-LICENSE.txt` | License notices for the two open-source libraries inside the built game: three.js, and the meshoptimizer decoder that comes with it | three.js authors; Arseny Kapoulkine | three.js file copied from the installed package, 0.188.0. The meshoptimizer one is the MIT text with the copyright line from its source file | MIT License, https://github.com/mrdoob/three.js/blob/dev/LICENSE and https://github.com/zeux/meshoptimizer/blob/master/LICENSE.md | 2026-12-26 |
| `public/licenses/rapier-LICENSE.txt` | License notice for the physics library inside the built game: Rapier, `@dimforge/rapier3d-compat` | Dimforge | Copied from the installed package, 0.21.0 | Apache License 2.0, https://github.com/dimforge/rapier.js/blob/master/LICENSE | 2026-12-26 |

## Picture sources

The pictures the textures above are made from. The Poly Haven ones are photos or scans. Of the nine ambientCG ones, eight are computer-made and one (SurfaceImperfections007) is made from photos, going by each page. Each page was opened on 2026-12-25 and says CC0 1.0. The originals are not in this repository; `tools/blender/fetch_photos.py` downloads them. A file named here also covers its Low copy.

| Source | By | How it was made | License / proof | Used in |
|---|---|---|---|---|
| dirt | Charlotte Baglioni, Poly Haven | From photos | CC0 1.0, https://polyhaven.com/a/dirt | `clay.webp`, `detail.webp` |
| brown_mud_dry | Rob Tuytel, Poly Haven | From photos | CC0 1.0, https://polyhaven.com/a/brown_mud_dry | `clods.webp`, `thrown.webp` |
| brown_mud_03 | Rob Tuytel, Poly Haven | From photos | CC0 1.0, https://polyhaven.com/a/brown_mud_03 | `mud.webp` |
| sparse_grass | Amal Kumar, Poly Haven | From photos | CC0 1.0, https://polyhaven.com/a/sparse_grass | `grass.webp` |
| garage_floor | Jenelle van Heerden, Poly Haven | From photos | CC0 1.0, https://polyhaven.com/a/garage_floor | `floor.webp` |
| worn_corrugated_iron | Jenelle van Heerden, Dimitrios Savva, Poly Haven | From photos | CC0 1.0, https://polyhaven.com/a/worn_corrugated_iron | `world.webp` |
| painted_metal_shutter | Dario Barresi, Rico Cilliers, Charlotte Baglioni, Poly Haven | From photos | CC0 1.0, https://polyhaven.com/a/painted_metal_shutter | `world.webp` |
| moonless_golf | Greg Zaal, Poly Haven | From photos | CC0 1.0, https://polyhaven.com/a/moonless_golf | `sky.webp` |
| qwantani_dusk_2 | Greg Zaal, Jarod Guest, Poly Haven | From photos | CC0 1.0, https://polyhaven.com/a/qwantani_dusk_2 | `sky.webp` |
| Rubber004 | ambientCG | Computer-made | CC0 1.0, https://ambientcg.com/a/Rubber004 | `tire.webp` |
| Metal009 | ambientCG | Computer-made | CC0 1.0, https://ambientcg.com/a/Metal009 | `metal.webp`, `world.webp` |
| Metal038 | ambientCG | Computer-made | CC0 1.0, https://ambientcg.com/a/Metal038 | `metal.webp` |
| Scratches002 | ambientCG | Computer-made | CC0 1.0, https://ambientcg.com/a/Scratches002 | `detail.webp` |
| Scratches005 | ambientCG | Computer-made | CC0 1.0, https://ambientcg.com/a/Scratches005 | `detail.webp` |
| SurfaceImperfections007 | ambientCG | From photos | CC0 1.0, https://ambientcg.com/a/SurfaceImperfections007 | `thrown.webp` |
| Fence003 | ambientCG | Computer-made | CC0 1.0, https://ambientcg.com/a/Fence003 | `fence.webp` |
| Concrete042A | ambientCG | Computer-made | CC0 1.0, https://ambientcg.com/a/Concrete042A | `world.webp` |
| PaintedMetal006 | ambientCG | Computer-made | CC0 1.0, https://ambientcg.com/a/PaintedMetal006 | `metal.webp`, `world.webp` |

## Made by code while the game runs

The code here is our own. Where it uses a texture, that file is logged above. All of it is our own work, made by the Artist seat (Claude Opus 5.6) on 2026-12-25.

| Where | What it makes |
|---|---|
| `src/view/track/roost.ts`, `src/view/shading/dirt.ts` | Thrown clay and dust round the still car |
| `src/view/race/dirt.ts` | Clay and dust off the tires while driving. Added 2026-12-26 |
| `src/view/track/glare.ts` | Glow round the lamps and the shafts of light under them |
| `src/view/track/surfaces.ts`, `src/view/shading/baked.ts` | Clay, soil, sky, fence and crowd shading |
| `src/view/shading/carShadow.ts`, `src/view/track/carLight.ts` | The car's shadows on the ground, and what its paint reflects |
| `src/view/garage/garageScene.ts` | Garage floor stains, joints and lighting |
| `src/view/car/carMaterial.ts` | Clay, dust, scuffs and dents on the car, and the tires' squat, wrinkles and wear |
| `src/view/audio/ambience.ts` | A trace of generator hum, 60 and 120 Hz, about 30 dB under the crowd |
| `src/view/audio/tires.ts` | Tires rolling and scrubbing on clay, and clods knocking on the panels, from random noise. Added 2026-12-26 |
| `src/view/ui/overlay.css` | Program paper, pit board and helmet edge |
