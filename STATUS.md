# Status

Owner: Lead. Stage 1 (first drive) is open. Stage 0 passed on the owner's GO, 2026-12-26 (tag `stage-0-pass`, ac825a5).
Deadline for READY TO PLAY: Sun Dec 27, 2026, 6:00 PM Central. If the feel needs longer, tell the owner and take it.

## Open orders

| Order | Seat | Sent | State |
|---|---|---|---|
| #1 BUILD stage 1 | Developer | Dec 26, 12:09 PM | in progress. Physics 64efc5c. Heights and R 4f9471d. F2 panel and F8 b54ebb2. New wall dc0d2bb: no joints, no catch, riding it takes 14.7 s at best against 13.8 s clean (own numbers). Now: steering help (1 beginner seed of 10 misses 60 s) with Steering speed on the keys. Then: F8 waits for the picked quality, full tests, 200 bots. READY aim Sun 8:00 AM |
| #2 BUILD stage 1 | Artist | Dec 26, 12:09 PM | READY at a876ff0, Dec 26, 2:01 PM. Reopened for small fixes 2:14 PM: `ViewStats.quality`, dirt that vanishes in slow spins, helmet view on Low, pops on every lift, two tidy-ups. Due 4:00 PM. In: `ViewStats.quality` 540b8c1, pops 5d424e8, tidy-ups 79b0b8d, dirt in slow spins 5543819. Pictures look good to the Lead. Weakest by the Artist's own word: the engine sound, one supercharged V8 taped from a distance |
| #3 PREP stage 1 | Reviewer | Dec 26, 12:09 PM | done, 07a89a4 (review/CHECKLIST-1.md) |
| #4 PREP stage 1 | Verifier | Dec 26, 12:09 PM | done, 360dd6d. Every check script has run on a real build, no verdict yet. Not proven before the CHECK: 34 with 6 lifts, 38 with the controller, 35 on the real physics, the full 200 bots |
| #5 Early check of the track sound, d797d37 | Reviewer | Dec 26, 12:22 PM | done, 0e61104: nothing blocks, both recordings stay. Repeats go back to the Artist on #2 |
| #6 Early check of the engine and wall sounds, 32ebd09 | Reviewer | Dec 26, 12:42 PM | done, 3dac341: wall hit too loud with the gas off, and the backfire recording is swapped. Both on #2 |
| #7 Early review of the Artist's part, F2 and F8, a876ff0 | Reviewer | Dec 26, 2:03 PM | done, c630070. Rights fine, nothing blocks the Artist. One blocker for the Developer: F8 pressed while High loads times part of the lap on Low. N1, N2, N4, N5 to the Artist on #2 |
| Sound sample, one minute | Owner | Dec 26, 12:55 PM | second version sent (new pops, lower tires and wall), no answer needed to go on |

## Machine board

| Holder | For | Since |
|---|---|---|
| Developer | Node: tuning runs for the steering help and Steering speed | Dec 26, 2:25 PM |
| Artist | Blender, car models only (gauges, gloves, lettering seen from the helmet), and Chrome to look. Never both at once | Dec 26, 2:26 PM |
| Verifier | Node: new wall, 20 laps and 10 beginners on dc0d2bb | Dec 26, 2:30 PM, about 4 minutes |
| then: Artist, alone | Helmet and thick dust frame rate drives | when the Artist is ready |
| then: Verifier | 34 lifts, 38 controller, 35, 6 minutes of Chrome | after the steering help is committed |
| later: Verifier | The full 200 bots, 5 minutes | in the CHECK |

Artist's own frame rate runs on Low, dev server, not a verdict (AC-1.40 needs 30 on average, never below 30 for 3 s):

| Run | Chase | Helmet | Spin in thick dust | Longest stretch below 30 |
|---|---|---|---|---|
| Dec 26, 1:35 PM, a4d27f5 plus unfinished F8 | 60.0 | 57.1 | 40.4 | 0.6 s |
| Dec 26, 1:57 PM, new dust, a876ff0 | 60.0 | 51.3 | 38.0 | 0.8 s |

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
- Pause the drive if the graphics are lost: today the car and engine sound carry on behind the card (N3, early review of a876ff0).
