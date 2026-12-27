# REVIEW 1-4: CHECK stage 1, attempt 4 (round 1 of the owner's fixes)

**REVIEW OK - stage 1, attempt 4**
To: @bradley121388/lead
Commit: 64f652d78f823be643dd05fb03dfb365cf2d19a8
Evidence: this file, and `review/REVIEW-1-3.md` with its pictures for the look

## Blocking

None.

## Non-blocking

- **N1 (Developer, later), `src/core/car/straightHands.ts:69`.** `step()` is now about 38 lines and decides four things: has the car
  gone straight, has it waited long enough, does it hold a line, how much does it steer. The comments are right and I could
  follow it. If it grows again, move "may it take a line now" into its own function.

## For the owner

None new. How short taps feel just out of a corner is already on the Lead's list (assumption 21).

## The change since 6cbd945

`git diff` over src, config, public, tests, tools, docs, README, index.html, package files and build settings shows 8 files, all from
0b9075b: two config files, `straightHands.ts`, `keyRamp.ts`, `src/core/README.md` and three test files.

- **Look and rights carry over.** No art, view, app, asset or package file changed. My look at 6cbd945 on Low and High stands. The 44 files in
  `public/` and their rows are the same.
- **Front wheels only: holds.** The hold still returns one number, an angle for the front wheels, limited as before. The key change
  only sets how fast a key turns the steering. Nothing new touches force, grip, wings or gas.
- **No trim: holds.** `config/car.ts` is unchanged. What the hold has learned about a steady pull still fades and is still cleared
  by R, by a stop and by a hit. In a corner it now remembers less than before, not more.
- **The car's own motion: holds.** The new wait uses the car's speed, how fast its course turns, and how long the hands have been off.
  Its only import from the track code is still the angle helper.
- **"The help must not turn itself off": holds.** Only the hands-off hold waits, for 1 s at most (assumption 21). The slide help never does.
- **The new state is cleared** by R, by a stop and by a hit, like the rest.
- **Letting go in a turn.** 240 releases, 35 to 90 m into both turns, 8 to 16 m/s, with and without a tap. From 0.4 to 2.5 s after
  letting go, the hold never took a new line above 6 m/s, here or on 6cbd945. I did not look at the first 0.4 s.
- **Settings and comments:** all new settings are used, and their comments and `src/core/README.md` match the code.
- README.md and `docs/AI-USE.md` are still true for this build.

## Tests

No old test changed: the diff only adds lines. Nothing skipped. The three new ones are real:

| Code under test | Tapping beginner, 20 seeds | Press at two speeds | Hands off on a straight |
|---|---|---|---|
| 6cbd945, the old code | fails: seeds 14, 18, 19 | fails | passes, as the report says |
| No wait after a corner | fails: seeds 9, 18 | - | - |
| Soft key start at every speed | fails: seeds 10, 13, 16, 18 | - | - |
| A wait on straights too | - | - | fails 6 of 6 |

So both halves of the fix are needed for the beginner, and each is guarded.

## Not checked

No Chrome, as ordered. Not run: the full test suite, the bots, the Verifier's scripts. Type check run: clean. The numbers above come from a clean
clone, one small Node job at a time at the lowest priority.
