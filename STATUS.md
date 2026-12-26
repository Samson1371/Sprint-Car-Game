# Status

Owner: Lead. Stage 1 (first drive) is open. Stage 0 passed on the owner's GO, 2026-12-26 (tag `stage-0-pass`, ac825a5).
Deadline for READY TO PLAY: Sun Dec 27, 2026, 6:00 PM Central. If the feel needs longer, tell the owner and take it.

## Open orders

| Order | Seat | Sent | State |
|---|---|---|---|
| #1 BUILD stage 1 | Developer | Dec 26, 12:09 PM | in progress. Physics 64efc5c. New heights, wall and R fixes 4f9471d. F2 panel and F8 b54ebb2, both worked in Chrome. Not committed: wall rebuilt as one surface (the old one could stop a car dead on a seam), some hits not reported yet, riding it now takes 15 to 17 s against 13.6 s clean; steering help damping, because 1 beginner seed of 10 misses the 60 s lap. Next: those, full tests, bots. READY aim Sun 8:00 AM |
| #2 BUILD stage 1 | Artist | Dec 26, 12:09 PM | in progress. Track sound d797d37. Race view, both cameras, pause and steering help 290f2fb. Track sound fixes 1d20a06. Engine, tire and wall sounds 32ebd09. Sound fixes and the Rapier license d60f9bb. Car light and dirt 82cbfb7. Smoother banking 0a2d7c6 (shape only, light still from the old bake). Mouse, controller and High mid-drive 6a9ff23. Trucks and new bake a4d27f5. Next: straight edge on the thick dust cloud, then the READY report. READY aim Sun 8:00 AM |
| #3 PREP stage 1 | Reviewer | Dec 26, 12:09 PM | done, 07a89a4 (review/CHECKLIST-1.md) |
| #4 PREP stage 1 | Verifier | Dec 26, 12:09 PM | scripts 34, 35, 37 and 38 run in Chrome, dd2735c. Left: 34 again, 30 to 32 on the real physics, 39, and 36 once the panel and F8 are in |
| #5 Early check of the track sound, d797d37 | Reviewer | Dec 26, 12:22 PM | done, 0e61104: nothing blocks, both recordings stay. Repeats go back to the Artist on #2 |
| #6 Early check of the engine and wall sounds, 32ebd09 | Reviewer | Dec 26, 12:42 PM | done, 3dac341: wall hit too loud with the gas off, and the backfire recording is swapped. Both on #2 |
| Sound sample, one minute | Owner | Dec 26, 12:55 PM | second version sent (new pops, lower tires and wall), no answer needed to go on |

## Machine board

| Holder | For | Since |
|---|---|---|
| Artist | Looks at the dust edge fix in Chrome | Dec 26, 1:55 PM |
| Verifier | Light Node runs: wall gap, solids check, one stuck bot | Dec 26, 1:39 PM, done about 1:56 PM |
| then: Artist, alone | The three frame rate drives again, from a clean copy | when both above are done, about 3 minutes |
| then: Developer | 1 minute runs to tune the steering help, later the bots | after the Artist |

Artist's own frame rate run on Low, Dec 26, 1:35 PM (a4d27f5 plus unfinished F8 files, dev server, not a verdict): chase 60.0,
helmet 57.1, spinning in thick dust 40.4. Longest stretch below 30: 0.6 s, in the dust.

## Check rounds

| Attempt | Commit | Review | Verify |
|---|---|---|---|

## To tell or ask the owner at READY TO PLAY

- Does the crowd or far-off racing ever sound like the same bit again, and is there any music in it or in the engine? No seat can hear.
- The engine comes from a supercharged V8, not a 410. The Reviewer found no whine in the parts used.

## Known limits carried from stage 0

- A real controller has not been tested, only a simulated one.
- The browser may keep sound off until a key or click, so a controller-only player may hear nothing at first.
- Nearest people in the grandstand are blocky with plain faces.
- Names: "no match found" is a web search result, not proof. Trademark registers were not searched.
- The first two commits on GitHub carry the owner's personal email as author. Changing that means rewriting public
  history: the owner decides.

## Later-stage ideas

- Tail tank: move the left rail's collar to the tank's skin (N1, attempt 3).
- `garageScene.ts:109`: free the reflection generator if drawing fails (N2, attempt 3).
- Nearest people in the grandstand: better shapes and faces (N3, attempt 3).
- Tests in `npm test` for the camera limits and the menu choices (review note N14), and for the fall-back to Low (N7, attempt 2).
- Long lines and `mesh_kit.py` (N8, attempt 2).
- The plain text start-up page is one small line: say which key reloads, and give it something to click (Verifier, attempt 3).
- Grip areas that can be told apart by eye while driving, and the rest of `specs/stage-1.md` that the owner's job message left out.
