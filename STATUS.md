# Status

Owner: Lead. Stage 1 (first drive) is in the owner's round 1 fixes: his notes of Dec 27, 9:07 AM, not a GO. Stage 0 passed on the
owner's GO, 2026-12-26 (tag `stage-0-pass`, ac825a5).
Deadline for READY TO PLAY round 1: Sun Dec 27, 2026, 8:00 PM Central. If the driving needs longer, tell the owner and take it.
Round 2 (upgrades) is closed until the owner has driven round 1 and says so.
Check rounds: attempt 4 of 5 passed both checks. Base for round 1: 257ab01, the same game as f2f026f.

## Open orders, round 1

| Order | Seat | Sent | State |
|---|---|---|---|
| #1 FIX round 1, then FIX attempt 3: AC-1.8 | Developer | Dec 27, 12:53 PM | READY, 0b9075b, 2:39 PM. 287 tests, 42-keys 0 FAIL, bots 199 of 200 (wall 22, assumption 19). Beginner 10 of 10, 112 of 120; in Chrome 17 of 21, 257ab01 10 of 10; with late keys copied in Node both builds 259 of 300 |
| #2 FIX round 1: AC-1.46 to 1.49 | Artist | Dec 27, 9:13 AM | done at 69f5a8c, 9:36 AM. Two items from the early review go on in #6 |
| #3 PREP round 1: baseline on 257ab01, new checks | Verifier | Dec 27, 9:13 AM | done, 9:47 AM, 7be36a8 (verify/evidence-1-r1-baseline/BASELINE.md). Every fault the owner named shows on 257ab01. Picture script works, 63a9cff. Three setup changes to 42-keys.mjs done, 8f5868e, 10:44 AM. Extra time in 32-bots.mjs done, 10af897 (assumption 18). Wall hits kept past 10 m and every such run listed, c03fe71, 11:21 AM. Script frozen, ready for the CHECK. The Lead looks at each listed run |
| #4 PREP round 1 | Reviewer | Dec 27, 9:13 AM | done, 9:19 AM, b9cc2fd (review/CHECKLIST-1-round1.md). Early review of the help and key code comes when the Developer has a commit |
| #5 Early review, ba409dc with the Artist's 69f5a8c | Reviewer | Dec 27, 9:37 AM | done, 9:47 AM, 98cdded. No hidden forces, no trim. P1 and P2 became AC-1.57. R1: marker tires flat up close. N1: arch cuts the names on the nose wing |
| #6 FIX from the early review: marker tires, nose wing names | Artist | Dec 27, 9:48 AM | done, 10:10 AM: names 1fd2265, tires ca7d9c9. Reviewer's early verdict OK, 6e53b8d. Judged again in the CHECK |
| #7 Early read of the driving code, 1d6873e | Reviewer | Dec 27, 10:53 AM | done, 11:00 AM, a17be6b: nothing blocks. N1 (too much slide on the first turn after a stop), N2 and N3 (two tests) go to the Developer on #1 |
| #8 CHECK attempt 3 | Verifier | Dec 27, 11:35 AM | done, 12:51 PM: VERIFY FAIL, cd83e6c (verify/VERIFY-1-3.md). AC-1.8 only: 5 of 10, 28 of 40 (257ab01: 39 of 40). AC-1.48 accepted by the Lead: wing 6.9 m, side boards 8.9 m (6a7f482) |
| #9 CHECK attempt 3 | Reviewer | Dec 27, 11:35 AM | done, 11:53 AM: REVIEW OK, 7cc6998 (review/REVIEW-1-3.md) |
| #10 CHECK attempt 4 | Verifier | Dec 27, 2:40 PM | done, 4:00 PM: VERIFY PASS, 611e283 (verify/VERIFY-1-4.md) |
| #11 CHECK attempt 4 | Reviewer | Dec 27, 2:40 PM | done, 2:46 PM: REVIEW OK, 1aed2fa and d86e437 (review/REVIEW-1-4.md) |
| #12 AC-1.45 and 0.20, the web link, 64f652d | Verifier | Dec 27, 4:02 PM | done, 4:09 PM: PASS, f32589d. The served files are identical to the build of 64f652d |
| READY TO PLAY round 1, 64f652d | Owner | Dec 27, 4:10 PM | open. Everyone stands by. Round 2 only after the owner has driven round 1 and says so |
| Were there earlier stage 1 notes? | Owner | Dec 27, 9:15 AM | answered: "Go by today's message" |

Handed over at 4:10 PM, before the 8:00 PM deadline. The Lead waits for the owner's answer.

## Orders before round 1 (numbers from the last room's board)

| Order | Seat | Sent | State |
|---|---|---|---|
| #1 BUILD stage 1 | Developer | Dec 26, 12:09 PM | READY at 08f40bd, Dec 26, 3:45 PM. The stricter bot rule found two faults, both fixed: a marker tire could throw the car 1.45 m up, and a flat-out ride into the wall could roll it. Weakest: quick swings from side to side |
| #2 BUILD stage 1 | Artist | Dec 26, 12:09 PM | READY at 0c0a0a7, Dec 26, 2:39 PM, and accepted for the CHECK. Wall sound plays a harder hit at once: 2b38728. Weakest: the engine sound and the pops, which no seat can hear |
| #3 PREP stage 1 | Reviewer | Dec 26, 12:09 PM | done, 07a89a4 (review/CHECKLIST-1.md) |
| #4 PREP stage 1 | Verifier | Dec 26, 12:09 PM | done, 5c9bbbc. Stricter stuck rule. Early run on bf4c1f3: wall check passes, the two silent knocks were the script's fault, 20 of 20 bots pass. Ready for the CHECK |
| #5 Early check of the track sound, d797d37 | Reviewer | Dec 26, 12:22 PM | done, 0e61104: nothing blocks, both recordings stay. Repeats go back to the Artist on #2 |
| #6 Early check of the engine and wall sounds, 32ebd09 | Reviewer | Dec 26, 12:42 PM | done, 3dac341: wall hit too loud with the gas off, and the backfire recording is swapped. Both on #2 |
| #7 Early review of the Artist's part, F2 and F8, a876ff0 | Reviewer | Dec 26, 2:03 PM | done, c630070. Rights fine, nothing blocks the Artist. One blocker for the Developer: F8 pressed while High loads times part of the lap on Low. N1, N2, N4, N5 to the Artist on #2 |
| #8 Early review of the physics, the wall and the Artist's fixes, 0c0a0a7 | Reviewer | Dec 26, 2:40 PM | done, 6716de1: no blocker. The Developer must commit tests for AC-1.2, 1.19 and 1.20 before the CHECK, and fix a light touch that hides a harder hit |
| #9 Early review of the Developer's last commits, bf4c1f3 | Reviewer | Dec 26, 3:15 PM | done, 7b6001e. Game code clean. One blocker in a test: the Developer's bots excuse stuck cars (AC-1.20). Wall sound still hides a quick harder hit, to the Artist |
| #10 CHECK attempt 1, 08f40bd | Verifier | Dec 26, 3:45 PM | done, 4:54 PM: VERIFY PASS, 888a371 (verify/VERIFY-1-1.md) |
| #11 CHECK attempt 1, 08f40bd | Reviewer | Dec 26, 3:45 PM | done, 4:44 PM: REVIEW FIX, e818853 (review/REVIEW-1-1.md). One blocker, for the Artist |
| #12 FIX attempt 1: lamp glow shines through the car in the helmet view | Artist | Dec 26, 4:55 PM | READY at f2f026f, Dec 26, 5:06 PM. Before and after pictures look right |
| #13 CHECK attempt 2, f2f026f | Verifier | Dec 26, 5:07 PM | done, 6:16 PM: VERIFY PASS, ba2f4e0 (verify/VERIFY-1-2.md) |
| #15 AC-1.45, the web link, f2f026f | Verifier | Dec 26, 6:16 PM | done, 6:20 PM: PASS, dc4dcb9 |
| READY TO PLAY stage 1, f2f026f | Owner | Dec 26, 6:21 PM | answered Dec 27, 9:07 AM with fixes, not a GO (docs/PLAYTESTS.md) |
| #14 CHECK attempt 2, f2f026f | Reviewer | Dec 26, 5:07 PM | done, 5:16 PM: REVIEW OK, 12c5e69 (review/REVIEW-1-2.md) |
| Sound sample, one minute | Owner | Dec 26, 12:55 PM | second version sent (new pops, lower tires and wall), no answer needed to go on |

## Machine board

| Holder | For | Since |
|---|---|---|
| free | | Dec 27, 4:00 PM |

Artist's own frame rate runs on Low, dev server, not a verdict (AC-1.40 needs 30 on average, never below 30 for 3 s):

| Run | Chase | Helmet | Spin in thick dust | Longest stretch below 30 |
|---|---|---|---|---|
| Dec 26, 1:35 PM, a4d27f5 plus unfinished F8 | 60.0 | 57.1 | 40.4 | 0.6 s |
| Dec 26, 1:57 PM, new dust, a876ff0 | 60.0 | 51.3 | 38.0 | 0.8 s |
| Dec 26, 2:35 PM, dirt fix and new car models, 0c0a0a7 without the wall | 60.0 | 56.5 | 49.6 | 0.1 s |

Verifier's frame rates on f2f026f, machine alone, Intel UHD 620, 1280x720:

| Drive | Average | Slowest 1% | Under 30 |
|---|---|---|---|
| Low, F8 chase, three runs | 60, 60, 60 | 58.9 to 59.2 | never |
| Low, helmet, 30 s | 60 | 58.8 | never |
| High, F8, one run, reported only | 38.7 | see verify/VERIFY-1-2.md | see verify/VERIFY-1-2.md |

The same on 64f652d, attempt 4: Low chase 60, 60, 60, slowest 1% 59.3 to 59.4. Low helmet 58.9, slowest 1% 29.9. High 34.1. Never under 30 on Low.

## Check rounds

| Attempt | Commit | Review | Verify |
|---|---|---|---|
| 1, Dec 26, 3:45 PM | 08f40bd | REVIEW FIX: R1, lamp glow shines through the wing and cage in the helmet view (AC-1.44, 1.41) | VERIFY PASS |
| 2, Dec 26, 5:07 PM | f2f026f | REVIEW OK | VERIFY PASS. Tag `stage-1-ready`, pushed to `main` 6:16 PM |
| 3, Dec 27, 11:35 AM, round 1 | 6cbd945 | REVIEW OK, 11:53 AM | VERIFY FAIL, 12:51 PM: AC-1.8, the beginner on the keys finishes 5 of 10 |
| 4, Dec 27, 2:40 PM, round 1 | 64f652d | REVIEW OK, 2:46 PM | VERIFY PASS, 4:00 PM. Tag `stage-1-ready-2`, pushed to `main` 4:01 PM |

## To tell or ask the owner at READY TO PLAY

- Does the crowd or far-off racing ever sound like the same bit again, and is there any music in it or in the engine? No seat can hear.
- The engine comes from a supercharged V8, not a 410. The Reviewer found no whine in the parts used.
- The gloves are now in each suit's color instead of black, so the hands can be seen. Black again if the owner wants it.
- The car has no reverse. Nose first into the wall or a marker tire, it needs R.
- After a long trip over the grass, that lap doesn't count, even if R puts the car back.
- On the keys, does the car swing too much from side to side on the straights? A script that taps full left and right swings it 20 degrees each way.
- The pops on a lift are measured, not heard: are they too loud, too soft or right?

- With the default steering help an ordinary slide throws only a few clods. The big clouds come with the help at 0. Enough dirt?
- In a slide the right hand drops out of the helmet picture. It is still on the wheel.

- Round 1: the nose wing now hides the clay closer than about 6.9 m in the helmet view, its side boards two thin strips out to 8.9 m. Its side boards have an arched lower edge to
  clear the front tires. In the very hardest landings with the wheels turned, a tire can still touch a board by about 16 mm.

- Round 1: with no key held the help holds the car straight on the straights only. In a turn, letting go eases the turn off as before.
  The Lead's reading of "holds the car straight": say so and ask if it feels right.

- Round 1: correction to what the Lead wrote him earlier: at help 0 the old build spins up to 6 m/s in 18 of 18 runs, not 17.
- Round 1: the tighter rear makes slides smaller. On 6cbd945 one of the Verifier's four key drivers holds 12 degrees or more in all
  ten turns, on the old build all four did. Ask: can you still throw it in and hold it with the gas?
- Round 1, known limit: on the back straight, left and gas held 1.5 s from 14.5 or 15 m/s (about 33 mph) take the car off the track, and it
  can still spin on the infield grass about a second after left is let go. The help is at full lock by then. All speeds he named hold.
- Round 1, known limit: about 1 wild run in 400 ends nose in at the wall after a hit at 41 to 43 degrees and needs R. The old build did it too.
  A wild driver now ends nose in at the wall about 13% more often than before (451 against 400 times in 600 runs).
- Round 1, 0b9075b: up to 20 m/s (45 mph) a key starts at full rate, not at 40%. With 40% the scripted beginner weaves
  through the turns. At speed his numbers stay.
- Round 1, same version: let go just out of a corner under 18 m/s (40 mph) and the car turns on for up to a
  second, at most 14 degrees at 10 m/s and 20 at 12 m/s, before the help holds it straight. The old build turned 33 and 25.
- Round 1, same version, weak spots: 3 of the Developer's 94 extra stops go a little over his limits on the gas (worst 2.27 degrees, 0.56 m).
  The Developer's own beginner touches the wall 22 times in 20 runs, 12 on f2f026f. On the Verifier's beginner the Lead counts
  17 touches in 40 laps, 4 on the old build, and 37 laps finished, 39 on the old build.
- Test lap: run F8 twice and send the second report. The first after loading has two slow frames that drag its slowest 1% down.
- Round 1, 0b9075b: below 20 m/s (45 mph) a small tap and an easy car for a beginner pull against each other. Just out of a corner a short tap
  left moves the car 0.62 m in the middle, 1.27 m at most in a second (0.43 and 0.69 on the old build). A short tap right can leave it up to
  0.42 m further left than no tap (8 of the Verifier's 120). But after a tap right the car now mostly goes straight or right (+0.7 degrees in the middle), where the old
  build went on left (-5.0). Ask: which way to lean, smaller taps or an easier car?

- Round 1: at help 0 the old test had full gas spinning the car from 7.8 m/s, but only the wall made it a spin. The test now asks for 6 m/s
  and counts only spins before a touch. A tighter rear spins less easily.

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
- Clods in the hardest spins at about 18 mph vanish before they land (N2, early review of 0c0a0a7).
- Red car: wider ribs on the glove, which look a little like finger bones (N3, same review).
- `straightHands.ts`: if `step()` grows again, move "may it take a line now" into its own function (N1, review 1-4).
- Split `src/core/car/car.ts`, now 391 lines: `push()` from slide to motion could be its own file (N4, early reads of 0c0a0a7 and 1d6873e).
- Chase camera on the grass can end up right against a parked truck (N1, review 1-1).
- High: motion blur shows as stripes on the wall close up (N2, review 1-1).
- F2: all sliders read 100% but four knobs sit in other places, because their ranges differ (N4, review 1-1).
- Low, helmet view: a white patch of lamp light sweeps over the roof panel for about 0.2 s in both turns. A dimmer one would look better (N1, review 1-2).
- Controller: a button pressed and let go while a new quality is being drawn (0.7 to 1.7 s of still picture) is lost. Pressing again works. Ruled a pass on AC-0.3 (Verifier, attempt 2).
