# How AI was used

Owner: Lead. Updated every stage. The hackathon asks for the tools and models used and what each one did.

| Tool or model | What it did | Stage |
|---|---|---|
| Claude (planning chat) | Helped the owner plan the game; drafted the mandates, skills, car contract and stage 1 spec | Before stage 1 |
| Claude Opus 5.6 in Claude Code, five seats run through Band | Lead: plan, orders, car contract. Developer: project setup, input, settings, tests. Artist: car, track, paint, menus, sound. Reviewer: name search, code, look and license checks. Verifier: check scripts and test runs | 0 |
| Blender 5.3, driven by the Artist's Python scripts | Builds the models and bakes the track lights | 0 |
| Web search | Tire and wing sizes; checking made-up names and car numbers against real ones | 0 |
| Claude Opus 5.6 in Claude Code, the same five seats | Lead: plan, orders, car contract. Developer: car physics, tires, wings, walls, laps, steering help, test driver, tuning panel, test lap report, tests. Artist: moving car, chase and helmet cameras, dirt, engine and track sound, pause and driving screens. Reviewer: code, look and license checks. Verifier: check scripts, bot drivers and test runs | 1 |
| Rapier 0.21.0 physics library | Moves the car's body. The tire and wing forces are our own code | 1 |
| Freesound recordings, all CC0, cut with FFmpeg by the Artist's scripts | The engine, crowd, far-off cars and wall sounds. Each recording and its maker is in `docs/ASSETS.md` | 1 |
| Blender 5.3 | Rebuilt the turn banking, infield trucks and drums, and the helmet view's gauges and gloves; baked the track lights again | 1 |

People: the owner supplied the real car specs (`docs/REAL-CAR-SPECS.md`) and the notes on the look (`docs/PLAYTESTS.md`).

## Reused from earlier work

- The factory setup (mandate structure, chain of command and check rounds) comes from the owner's earlier
  Dark Factory Hackathon entry, https://github.com/Samson1371/forwardops-exposure. It was rewritten for this
  game. No game code or art was reused. The game is new and built for this hackathon.
