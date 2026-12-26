# How AI was used

Owner: Lead. Updated every stage. The hackathon asks for the tools and models used and what each one did.

| Tool or model | What it did | Stage |
|---|---|---|
| Claude (planning chat) | Helped the owner plan the game; drafted the mandates, skills, car contract and stage 1 spec | Before stage 1 |
| Claude Opus 5.6 in Claude Code, five seats run through Band | Lead: plan, orders, car contract. Developer: project setup, input, settings, tests. Artist: car, track, paint, menus, sound. Reviewer: name search, code, look and license checks. Verifier: check scripts and test runs | 0 |
| Blender 5.3, driven by the Artist's Python scripts | Builds the models and bakes the track lights | 0 |
| Web search | Tire and wing sizes; checking made-up names and car numbers against real ones | 0 |

People: the owner supplied the real car specs (`docs/REAL-CAR-SPECS.md`) and the notes on the look (`docs/PLAYTESTS.md`).

## Reused from earlier work

- The factory setup (mandate structure, chain of command and check rounds) comes from the owner's earlier
  Dark Factory Hackathon entry, https://github.com/Samson1371/forwardops-exposure. It was rewritten for this
  game. No game code or art was reused. The game is new and built for this hackathon.
