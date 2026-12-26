# Status

Owner: Lead. Stage 0 (look test) is open. Deadline for READY TO PLAY: Sun Dec 27, 2026, 6:00 PM Central.

## Open orders

| Order | Seat | Sent | State |
|---|---|---|---|
| BUILD stage 0 | Developer | Dec 25 | READY at e2d60e8 |
| BUILD stage 0 | Artist | Dec 25 | READY at 4f8fdcf |
| CHECK attempt 1, commit 4f8fdcf | Verifier | Dec 25 | VERIFY PASS (a3ae36f) |
| CHECK attempt 1, commit 4f8fdcf | Reviewer | Dec 25 | REVIEW CHANGES (4373b7b): R1 floating bars, R2 striped rubber, R3 High download retry |
| FIX attempt 1, part 1: R1 to R3 and polish | Artist | Dec 25 | R1 at 9a56f7d, R2 at 21cddff, R3 at 6150e3d, license files at a9d1baf; polish at 5b09da7 and 8338ce2; READY due Sat Dec 26, 10:00 PM Central |
| FIX attempt 1: load-failure fallback in main.ts (N2) | Developer | Dec 25 | READY at d33942f, 69 tests passed; real failed load not checked yet |
| FIX attempt 1, part 2: top wing, 22 degrees at 2.40 m, braces (AC-0.25) | Artist | Dec 25 | committed at ea03364; Verifier's early reading of scripts 02 and 04: 0 FAIL on both models; Artist measures 19 degrees of helmet view; same READY as part 1 |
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
| Artist | FIX attempt 1 | Dec 25, 23:20 |

## Add to CHECK attempt 2

- Verifier: block a model file on first load and look for the styled card with the real cause. Turn WebGL off and look for
  the card or the plain text. Never a blank page, and never stuck on the loading screen.
- Verifier: block a High file and look for a message, with no endless retry (R3).
- Verifier: after the frame rate test, a few extra minutes to try script 16 and the helmet camera check on the stand-in.
- Limits ruled Dec 25: wing angle 22 +/- 0.5 along the side boards; brace gap to the board's top edge 0.10 m at most; helmet
  view fails under 5 degrees above level. Report the measured view, and tell the Lead if it is under 15.

## To tell the owner at READY TO PLAY

- Any car sizes that conflicted, and the closest fit used.
- Top wing: 22 degrees at 2.40 m, the owner's choice. The options came from five photos read by eye, about 3 degrees either way.
- Privacy: the first two commits on GitHub carry the owner's personal email as author, and several files show the Windows
  user name in folder paths. Changing the old commits means rewriting public history: the owner decides.
- The Artist's guesses to correct: nose wing angle 13, oil tank on the right beside the engine,
  frame and hood shape, wheel offsets.

## Known limits to tell the owner

- Names: "no match found" is a web search result, not proof. Trademark registers were not searched. No pictures of real
  63J or 29H cars were found, so their look is not compared with ours.
- A real controller has not been tested, only a simulated one.
- The browser may keep sound off until a key or click, so a controller-only player may hear nothing at first (being measured).

## Check rounds

| Attempt | Commit | Review | Verify |
|---|---|---|---|
| 1 | 4f8fdcf | CHANGES, 3 blocking | PASS |

## Later-stage ideas

- Tests in `npm test` for the camera limits and the menu choices (review note N14).
