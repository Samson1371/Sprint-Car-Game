# Status

Owner: Lead. Stage 0 (look test) is READY TO PLAY at ac825a5 (tag `stage-0-ready`, on `main`) and waits for the owner's notes or GO. Deadline for READY TO PLAY: Sun Dec 27, 2026, 6:00 PM Central.

## Open orders

| Order | Seat | Sent | State |
|---|---|---|---|
| BUILD stage 0 | Developer | Dec 25 | READY at e2d60e8 |
| BUILD stage 0 | Artist | Dec 25 | READY at 4f8fdcf |
| CHECK attempt 1, commit 4f8fdcf | Verifier | Dec 25 | VERIFY PASS (a3ae36f) |
| CHECK attempt 1, commit 4f8fdcf | Reviewer | Dec 25 | REVIEW CHANGES (4373b7b): R1 floating bars, R2 striped rubber, R3 High download retry |
| FIX attempt 1, part 1: R1 to R3 and polish | Artist | Dec 25 | READY at 8a3612e; N10 not done, accepted |
| FIX attempt 1: load-failure fallback in main.ts (N2) | Developer | Dec 25 | READY at d33942f, 69 tests passed; real failed load not checked yet |
| FIX attempt 1, part 2: top wing, 22 degrees at 2.40 m, braces (AC-0.25) | Artist | Dec 25 | READY at 8a3612e |
| CHECK attempt 2, commit 8a3612e | Verifier | Dec 26 | VERIFY FAIL (2e7429b): AC-0.3, Reload on the failure cards works by mouse only. Ruled Dec 26: a failure card is a screen. FIX goes out after the Reviewer's verdict |
| CHECK attempt 2, commit 8a3612e | Reviewer | Dec 26 | REVIEW CHANGES (5b84413): R4, same fault as the Verifier's. R1 to R3 fixed, top wing passes for look |
| FIX attempt 2: Lights out card, N1 to N6 | Artist | Dec 26 | READY at ac825a5 |
| CHECK attempt 3, commit ac825a5 | Verifier | Dec 26 | VERIFY PASS (8ff6289) |
| CHECK attempt 3, commit ac825a5 | Reviewer | Dec 26 | REVIEW OK (5616943) |
| CHECK AC-0.20, the published link | Verifier | Dec 26 | VERIFY PASS (7378bba) |
| READY TO PLAY stage 0 | Owner | Dec 26 | waiting for notes or GO |
| FIX attempt 2: keyboard and controller on the start-up failure cards | Developer | Dec 26 | READY at 3b9ed96, 77 tests passed; script 17 passes on both start-up cards |
| PREP attempt 2: wing sizes, AC-0.25, failed loads | Verifier | Dec 25 | done, 2b6acee; script 16 and the helmet camera check not run yet, they need the machine |
| Side panels, top wing | Owner | Dec 25 | answered: panels stay off; braces and steeper; 22 degrees at 2.40 m |
| FIX car, owner's six notes | Artist | Dec 25 | in 4f8fdcf, under check |
| FIX realism, owner's second notes | Artist | Dec 25 | in 4f8fdcf, under check |
| FIX tires, owner's tire notes | Artist | Dec 25 | in 4f8fdcf, under check |
| Tire name search | Reviewer | Dec 25 | done, 85481b6: CLODHOPPER clear, MARSH HEN out |
| Name search (#5) | Reviewer | Dec 25 | done, d5f3bc7; new lettering needs a new search |
| PREP stage 0 | Reviewer | Dec 25 | done, bf63e55 |
| PREP stage 0 | Verifier | Dec 25 | done, ba151a3; frame rate script first runs in the CHECK |

## Machine board

| Holder | For | Since |
|---|---|---|
| nobody | | |

## To tell the owner at READY TO PLAY

- Any car sizes that conflicted, and the closest fit used.
- Top wing: 22 degrees at 2.40 m, the owner's choice. The options came from five photos read by eye, about 3 degrees either way.
- Privacy: the first two commits on GitHub carry the owner's personal email as author, and several files show the Windows
  user name in folder paths. Changing the old commits means rewriting public history: the owner decides.
- The Artist's guesses to correct: nose wing angle 13, oil tank on the right beside the engine,
  frame and hood shape, wheel offsets.

## Known limits to tell the owner

- High is not judged for speed in stage 0. On this laptop at 1280x720 it averaged 40 (helmet) to 59 (garage) frames a second,
  with the slowest 1% near 30.
- Helmet view: the driver's gloves are mostly hidden behind the buttons (N10).
- Nearest people in the grandstand are blocky with plain faces (Artist's weakest part).
- Names: "no match found" is a web search result, not proof. Trademark registers were not searched. No pictures of real
  63J or 29H cars were found, so their look is not compared with ours.
- A real controller has not been tested, only a simulated one. On a start-up failure card it may need two presses of A.
- The browser may keep sound off until a key or click, so a controller-only player may hear nothing at first.

## Check rounds

| Attempt | Commit | Review | Verify |
|---|---|---|---|
| 1 | 4f8fdcf | CHANGES, 3 blocking | PASS |
| 2 | 8a3612e | CHANGES, 1 blocking (same as Verify) | FAIL, 1 (AC-0.3 on failure cards) |
| 3 | ac825a5 | OK | PASS |

## Later-stage ideas

- Tail tank: move the left rail's collar to the tank's skin (N1, attempt 3).
- `garageScene.ts:109`: free the reflection generator if drawing fails (N2, attempt 3).
- Nearest people in the grandstand: better shapes and faces (N3, attempt 3).
- Tests in `npm test` for the camera limits and the menu choices (review note N14), and for the fall-back to Low (N7, attempt 2).
- Long lines and `mesh_kit.py` (N8, attempt 2).
- The plain text start-up page is one small line: say which key reloads, and give it something to click (Verifier, attempt 3).
